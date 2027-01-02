package server_test

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"community-board/backend/internal/api"
	"community-board/backend/internal/server"
	"community-board/backend/internal/testdb"
)

var baseTime = time.Date(2026, 11, 1, 9, 0, 0, 0, time.UTC)

// testOrigin은 테스트 서버의 앱 출처(APP_ORIGIN)다. 상태를 바꾸는 요청에 Origin 헤더로 단다.
const testOrigin = "http://localhost:3000"

// newTestServer는 테스트 DB를 비우고, 생성된 핸들러를 띄운 httptest 서버를 돌려준다.
func newTestServer(t *testing.T) (*httptest.Server, *pgxpool.Pool) {
	t.Helper()
	pool := testdb.Open(t)
	ts := httptest.NewServer(server.Handler(server.New(pool, testOrigin), http.NewServeMux()))
	t.Cleanup(ts.Close)
	return ts, pool
}

// get은 path로 GET 요청을 보내고 상태 코드를 돌려준다. out이 nil이 아니면 본문을 JSON으로 읽는다.
func get(t *testing.T, ts *httptest.Server, path string, out any) int {
	t.Helper()
	res, err := http.Get(ts.URL + path)
	if err != nil {
		t.Fatalf("GET %s: %v", path, err)
	}
	defer func() { _ = res.Body.Close() }()
	if out != nil {
		if err := json.NewDecoder(res.Body).Decode(out); err != nil {
			t.Fatalf("GET %s: decode body: %v", path, err)
		}
	}
	return res.StatusCode
}

// seedPosts는 회원 한 명이 쓴 게시글 n개를 1분 간격으로 넣는다. i번째(1부터) 글의 조회수는 i다.
func seedPosts(t *testing.T, pool *pgxpool.Pool, n int) (authorID int64, posts []testdb.Post, ids []int64) {
	t.Helper()
	authorID = testdb.InsertMember(t, pool, "작성자1")
	for i := 1; i <= n; i++ {
		p := testdb.Post{
			AuthorID:  authorID,
			Title:     fmt.Sprintf("게시글 %d", i),
			Body:      fmt.Sprintf("본문 %d", i),
			ViewCount: i,
			CreatedAt: baseTime.Add(time.Duration(i) * time.Minute),
		}
		posts = append(posts, p)
		ids = append(ids, testdb.InsertPost(t, pool, p))
	}
	return authorID, posts, ids
}

func TestListPosts_FirstPage(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID, posts, ids := seedPosts(t, pool, 45)
	testdb.InsertComment(t, pool, ids[44], authorID, false)
	testdb.InsertComment(t, pool, ids[44], authorID, false)

	var got api.PostPage
	if code := get(t, ts, "/posts", &got); code != http.StatusOK {
		t.Fatalf("ListPosts() status = %d, want %d", code, http.StatusOK)
	}
	if got.TotalPages != 3 {
		t.Errorf("ListPosts().totalPages = %d, want 3", got.TotalPages)
	}
	if got.Page != 1 {
		t.Errorf("ListPosts().page = %d, want 1", got.Page)
	}
	if len(got.Items) != 20 {
		t.Fatalf("len(ListPosts().items) = %d, want 20", len(got.Items))
	}
	// 최신순: 45번째 글부터 26번째 글까지.
	for i, item := range got.Items {
		n := 45 - i
		p := posts[n-1]
		wantComments := 0
		if n == 45 {
			wantComments = 2
		}
		want := api.PostSummary{
			Id:             ids[n-1],
			Title:          p.Title,
			AuthorNickname: "작성자1",
			CreatedAt:      p.CreatedAt,
			ViewCount:      p.ViewCount,
			CommentCount:   wantComments,
		}
		// API는 시각을 UTC로 준다(plan.md 3절 "시각").
		if item.CreatedAt.Location() != time.UTC {
			t.Errorf("ListPosts().items[%d].createdAt = %v, want UTC", i, item.CreatedAt)
		}
		if !item.CreatedAt.Equal(want.CreatedAt) {
			t.Errorf("ListPosts().items[%d].createdAt = %v, want %v", i, item.CreatedAt, want.CreatedAt)
		}
		item.CreatedAt = want.CreatedAt
		if item != want {
			t.Errorf("ListPosts().items[%d] = %+v, want %+v", i, item, want)
		}
	}
}

func TestListPosts_LastPage(t *testing.T) {
	ts, pool := newTestServer(t)
	_, _, ids := seedPosts(t, pool, 45)

	var got api.PostPage
	if code := get(t, ts, "/posts?page=3", &got); code != http.StatusOK {
		t.Fatalf("ListPosts(page=3) status = %d, want %d", code, http.StatusOK)
	}
	var gotIDs []int64
	for _, item := range got.Items {
		gotIDs = append(gotIDs, item.Id)
	}
	// 41~45번째로 최신인 글은 가장 오래된 5개다.
	want := []int64{ids[4], ids[3], ids[2], ids[1], ids[0]}
	if fmt.Sprint(gotIDs) != fmt.Sprint(want) {
		t.Errorf("ListPosts(page=3) ids = %v, want %v", gotIDs, want)
	}
	if got.Page != 3 || got.TotalPages != 3 {
		t.Errorf("ListPosts(page=3) page, totalPages = %d, %d, want 3, 3", got.Page, got.TotalPages)
	}
}

func TestListPosts_ExcludesDeletedPosts(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID, _, ids := seedPosts(t, pool, 20)
	deletedAt := baseTime.Add(time.Hour)
	deletedID := testdb.InsertPost(t, pool, testdb.Post{
		AuthorID: authorID, Title: "삭제된 글", Body: "본문",
		CreatedAt: baseTime.Add(time.Hour), DeletedAt: &deletedAt,
	})

	var got api.PostPage
	if code := get(t, ts, "/posts", &got); code != http.StatusOK {
		t.Fatalf("ListPosts() status = %d, want %d", code, http.StatusOK)
	}
	// 삭제된 글을 세면 21개라 2페이지가 된다.
	if got.TotalPages != 1 {
		t.Errorf("ListPosts().totalPages = %d, want 1", got.TotalPages)
	}
	if len(got.Items) != 20 {
		t.Errorf("len(ListPosts().items) = %d, want 20", len(got.Items))
	}
	for _, item := range got.Items {
		if item.Id == deletedID {
			t.Errorf("ListPosts().items has deleted post %d", deletedID)
		}
	}
	if len(got.Items) > 0 && got.Items[0].Id != ids[19] {
		t.Errorf("ListPosts().items[0].id = %d, want %d", got.Items[0].Id, ids[19])
	}
}

func TestListPosts_ExcludesDeletedComments(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID, _, ids := seedPosts(t, pool, 1)
	testdb.InsertComment(t, pool, ids[0], authorID, false)
	testdb.InsertComment(t, pool, ids[0], authorID, true)

	var got api.PostPage
	if code := get(t, ts, "/posts", &got); code != http.StatusOK {
		t.Fatalf("ListPosts() status = %d, want %d", code, http.StatusOK)
	}
	if len(got.Items) != 1 || got.Items[0].CommentCount != 1 {
		t.Errorf("ListPosts().items = %+v, want one item with commentCount 1", got.Items)
	}
}

func TestListPosts_BeyondLastPage(t *testing.T) {
	ts, pool := newTestServer(t)
	seedPosts(t, pool, 45)

	for _, page := range []string{"4", "99999999999"} {
		var got api.PostPage
		if code := get(t, ts, "/posts?page="+page, &got); code != http.StatusOK {
			t.Fatalf("ListPosts(page=%s) status = %d, want %d", page, code, http.StatusOK)
		}
		if got.Items == nil || len(got.Items) != 0 {
			t.Errorf("ListPosts(page=%s).items = %v, want []", page, got.Items)
		}
		if got.TotalPages != 3 {
			t.Errorf("ListPosts(page=%s).totalPages = %d, want 3", page, got.TotalPages)
		}
	}
}

func TestListPosts_NoPosts(t *testing.T) {
	ts, _ := newTestServer(t)

	var got api.PostPage
	if code := get(t, ts, "/posts", &got); code != http.StatusOK {
		t.Fatalf("ListPosts() status = %d, want %d", code, http.StatusOK)
	}
	if got.Items == nil || len(got.Items) != 0 || got.TotalPages != 0 {
		t.Errorf("ListPosts() = %+v, want empty items and totalPages 0", got)
	}
}

func TestListPosts_InvalidPage(t *testing.T) {
	ts, _ := newTestServer(t)

	for _, page := range []string{"0", "-1", "abc"} {
		var got api.Error
		if code := get(t, ts, "/posts?page="+page, &got); code != http.StatusBadRequest {
			t.Errorf("ListPosts(page=%s) status = %d, want %d", page, code, http.StatusBadRequest)
		}
		if got.Message == "" {
			t.Errorf("ListPosts(page=%s) body has no Error message", page)
		}
	}
}

// postsPath는 쿼리를 붙인 목록 경로다. kv는 이름, 값 순서이고 값은 인코딩된다.
func postsPath(kv ...string) string {
	v := url.Values{}
	for i := 0; i+1 < len(kv); i += 2 {
		v.Add(kv[i], kv[i+1])
	}
	return "/posts?" + v.Encode()
}

// listPage는 path로 목록을 읽는다. 200이 아니면 테스트를 멈춘다.
func listPage(t *testing.T, ts *httptest.Server, path string) api.PostPage {
	t.Helper()
	var got api.PostPage
	if code := get(t, ts, path, &got); code != http.StatusOK {
		t.Fatalf("ListPosts(%s) status = %d, want %d", path, code, http.StatusOK)
	}
	return got
}

func itemIDs(items []api.PostSummary) []int64 {
	ids := []int64{}
	for _, item := range items {
		ids = append(ids, item.Id)
	}
	return ids
}

// insertPostAt은 baseTime에서 minute분 뒤에 쓴 게시글을 넣는다.
func insertPostAt(t *testing.T, pool *pgxpool.Pool, authorID int64, minute int, title, body string) int64 {
	t.Helper()
	return testdb.InsertPost(t, pool, testdb.Post{
		AuthorID: authorID, Title: title, Body: body,
		CreatedAt: baseTime.Add(time.Duration(minute) * time.Minute),
	})
}

// searchPosts는 시나리오 1, 2의 데이터다. 제목에 "모임"이 든 글 2개, 내용에만 든 글 1개, 삭제된 글 1개(제목에 "모임"), 맞지 않는 글 1개.
type searchPosts struct {
	titleOld, titleNew, bodyOnly int64
}

func seedSearchPosts(t *testing.T, pool *pgxpool.Pool) searchPosts {
	t.Helper()
	whale := testdb.InsertMember(t, pool, "푸른고래")
	wind := testdb.InsertMember(t, pool, "산바람")
	var s searchPosts
	s.titleOld = insertPostAt(t, pool, whale, 1, "주말 모임 공지", "토요일 9시")
	s.titleNew = insertPostAt(t, pool, wind, 2, "Hiking 모임 후기", "즐거웠어요")
	s.bodyOnly = insertPostAt(t, pool, whale, 3, "북한산 일정", "다음 모임은 일요일")
	deletedAt := baseTime.Add(time.Hour)
	testdb.InsertPost(t, pool, testdb.Post{
		AuthorID: wind, Title: "삭제된 모임 글", Body: "본문",
		CreatedAt: baseTime.Add(4 * time.Minute), DeletedAt: &deletedAt,
	})
	insertPostAt(t, pool, wind, 5, "장비 추천", "배낭")
	return s
}

func TestListPosts_SearchTitle(t *testing.T) {
	ts, pool := newTestServer(t)
	s := seedSearchPosts(t, pool)

	path := postsPath("field", "title", "q", "모임")
	got := listPage(t, ts, path)
	if want := []int64{s.titleNew, s.titleOld}; !slices.Equal(itemIDs(got.Items), want) {
		t.Errorf("ListPosts(%s) ids = %v, want %v", path, itemIDs(got.Items), want)
	}
	if got.Page != 1 || got.TotalPages != 1 {
		t.Errorf("ListPosts(%s) page, totalPages = %d, %d, want 1, 1", path, got.Page, got.TotalPages)
	}
}

func TestListPosts_SearchAll(t *testing.T) {
	ts, pool := newTestServer(t)
	s := seedSearchPosts(t, pool)

	want := []int64{s.bodyOnly, s.titleNew, s.titleOld}
	// field가 없으면 all이다.
	for _, path := range []string{postsPath("field", "all", "q", "모임"), postsPath("q", "모임")} {
		got := listPage(t, ts, path)
		if !slices.Equal(itemIDs(got.Items), want) {
			t.Errorf("ListPosts(%s) ids = %v, want %v", path, itemIDs(got.Items), want)
		}
		if got.TotalPages != 1 {
			t.Errorf("ListPosts(%s).totalPages = %d, want 1", path, got.TotalPages)
		}
	}
}

func TestListPosts_SearchAuthor(t *testing.T) {
	ts, pool := newTestServer(t)
	whale := testdb.InsertMember(t, pool, "푸른고래")
	hunt := testdb.InsertMember(t, pool, "고래사냥")
	wind := testdb.InsertMember(t, pool, "산바람")
	w1 := insertPostAt(t, pool, whale, 1, "첫 글", "본문")
	w2 := insertPostAt(t, pool, whale, 2, "둘째 글", "본문")
	h1 := insertPostAt(t, pool, hunt, 3, "장비 추천", "배낭")
	w3 := insertPostAt(t, pool, whale, 4, "셋째 글", "본문")
	insertPostAt(t, pool, wind, 5, "고래 이야기", "고래")

	tests := []struct {
		q    string
		want []int64
	}{
		{"푸른고래", []int64{w3, w2, w1}},
		// 닉네임의 일부만 맞아도 된다(CB-D-026). 제목과 내용은 보지 않는다.
		{"고래", []int64{w3, h1, w2, w1}},
	}
	for _, tt := range tests {
		path := postsPath("field", "author", "q", tt.q)
		got := listPage(t, ts, path)
		if !slices.Equal(itemIDs(got.Items), tt.want) {
			t.Errorf("ListPosts(%s) ids = %v, want %v", path, itemIDs(got.Items), tt.want)
		}
	}
}

func TestListPosts_SearchMatching(t *testing.T) {
	ts, pool := newTestServer(t)
	author := testdb.InsertMember(t, pool, "작성자1")
	titles := []string{
		"Hiking 모임 후기", "100% 완주", "1000미터 고지", "a_c 표기", "abc 표기",
		`역슬래시 \ 표기`, "끈 묶는 법", "끈묶는법",
	}
	for i, title := range titles {
		insertPostAt(t, pool, author, i+1, title, "본문")
	}

	tests := []struct {
		name string
		q    string
		want []string
	}{
		{"영문 소문자", "hiking", []string{"Hiking 모임 후기"}},
		{"영문 대문자", "HIKING", []string{"Hiking 모임 후기"}},
		{"퍼센트", "100%", []string{"100% 완주"}},
		{"밑줄", "a_c", []string{"a_c 표기"}},
		{"역슬래시", `\`, []string{`역슬래시 \ 표기`}},
		{"안의 공백", "끈 묶", []string{"끈 묶는 법"}},
		{"앞뒤 공백", "  hiking\n", []string{"Hiking 모임 후기"}},
		// DB의 text에 담을 수 없는 값은 어느 글과도 맞지 않는다.
		{"널 문자", "hiking\x00", nil},
		{"UTF-8이 아닌 값", "hiking\xff", nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			path := postsPath("field", "title", "q", tt.q)
			got := listPage(t, ts, path)
			var gotTitles []string
			for _, item := range got.Items {
				gotTitles = append(gotTitles, item.Title)
			}
			if !slices.Equal(gotTitles, tt.want) {
				t.Errorf("ListPosts(%s) titles = %q, want %q", path, gotTitles, tt.want)
			}
		})
	}
}

func TestListPosts_EmptyQuery(t *testing.T) {
	ts, pool := newTestServer(t)
	s := seedSearchPosts(t, pool)

	// 삭제되지 않은 글 4개 전체(CB-FR-006, CB-D-027).
	all := listPage(t, ts, "/posts")
	if len(all.Items) != 4 {
		t.Fatalf("len(ListPosts().items) = %d, want 4", len(all.Items))
	}
	want := itemIDs(all.Items)
	if want[1] != s.bodyOnly {
		t.Fatalf("ListPosts().items[1].id = %d, want %d", want[1], s.bodyOnly)
	}
	for _, field := range []string{"", "all", "title", "author"} {
		for _, q := range []*string{nil, ptr(""), ptr("   "), ptr(" \n\t ")} {
			var kv []string
			if field != "" {
				kv = append(kv, "field", field)
			}
			if q != nil {
				kv = append(kv, "q", *q)
			}
			path := postsPath(kv...)
			got := listPage(t, ts, path)
			if !slices.Equal(itemIDs(got.Items), want) || got.TotalPages != 1 {
				t.Errorf("ListPosts(%s) ids, totalPages = %v, %d, want %v, 1", path, itemIDs(got.Items), got.TotalPages, want)
			}
		}
	}
}

func ptr(s string) *string { return &s }

func TestListPosts_SearchPaging(t *testing.T) {
	ts, pool := newTestServer(t)
	author := testdb.InsertMember(t, pool, "작성자1")
	var matched []int64 // 오래된 순
	for i := 1; i <= 26; i++ {
		// 다섯 번째마다 맞지 않는 글을 끼운다.
		if i%5 == 0 {
			insertPostAt(t, pool, author, i, fmt.Sprintf("기타 %d", i), "본문")
			continue
		}
		matched = append(matched, insertPostAt(t, pool, author, i, fmt.Sprintf("모임 %d", i), "본문"))
	}
	if len(matched) != 21 {
		t.Fatalf("len(matched) = %d, want 21", len(matched))
	}
	newest := matched[20]
	testdb.InsertComment(t, pool, newest, author, false)
	testdb.InsertComment(t, pool, newest, author, false)
	testdb.InsertComment(t, pool, newest, author, true)

	page1 := listPage(t, ts, postsPath("field", "title", "q", "모임"))
	var want1 []int64
	for i := 20; i >= 1; i-- {
		want1 = append(want1, matched[i])
	}
	if !slices.Equal(itemIDs(page1.Items), want1) {
		t.Errorf("ListPosts(page=1) ids = %v, want %v", itemIDs(page1.Items), want1)
	}
	if page1.TotalPages != 2 {
		t.Errorf("ListPosts(page=1).totalPages = %d, want 2", page1.TotalPages)
	}
	if len(page1.Items) > 0 && page1.Items[0].CommentCount != 2 {
		t.Errorf("ListPosts(page=1).items[0].commentCount = %d, want 2", page1.Items[0].CommentCount)
	}

	page2 := listPage(t, ts, postsPath("field", "title", "q", "모임", "page", "2"))
	if want := []int64{matched[0]}; !slices.Equal(itemIDs(page2.Items), want) {
		t.Errorf("ListPosts(page=2) ids = %v, want %v", itemIDs(page2.Items), want)
	}
	if page2.Page != 2 || page2.TotalPages != 2 {
		t.Errorf("ListPosts(page=2) page, totalPages = %d, %d, want 2, 2", page2.Page, page2.TotalPages)
	}

	page3 := listPage(t, ts, postsPath("field", "title", "q", "모임", "page", "3"))
	if page3.Items == nil || len(page3.Items) != 0 || page3.TotalPages != 2 {
		t.Errorf("ListPosts(page=3) = %+v, want empty items and totalPages 2", page3)
	}
}

func TestListPosts_InvalidField(t *testing.T) {
	ts, pool := newTestServer(t)
	seedSearchPosts(t, pool)

	// field를 q보다 먼저 검사한다(data-model.md 검색 조건.field).
	for _, path := range []string{
		postsPath("field", "nickname", "q", "모임"),
		postsPath("field", "", "q", "모임"),
		postsPath("field", "nickname", "q", ""),
		postsPath("field", "nickname"),
	} {
		var got api.Error
		if code := get(t, ts, path, &got); code != http.StatusBadRequest {
			t.Errorf("ListPosts(%s) status = %d, want %d", path, code, http.StatusBadRequest)
		}
		if got.Message == "" {
			t.Errorf("ListPosts(%s) body has no Error message", path)
		}
	}
}

// sortPosts는 정렬 테스트의 데이터다(quickstart.md "준비"의 표). p[0]이 가장 오래된 1번 글이다.
// 조회수 50, 10, 30, 30, 0. 삭제되지 않은 댓글 1, 3, 0, 2, 0개이고 3번 글에는 삭제된 댓글만 5개 있다.
// 조회수와 댓글이 가장 많은 삭제된 글도 하나 넣는다.
type sortPosts struct {
	author int64
	p      [5]int64
}

func seedSortPosts(t *testing.T, pool *pgxpool.Pool) sortPosts {
	t.Helper()
	s := sortPosts{author: testdb.InsertMember(t, pool, "푸른고래")}
	views := [5]int{50, 10, 30, 30, 0}
	comments := [5]int{1, 3, 0, 2, 0}
	for i := range s.p {
		s.p[i] = testdb.InsertPost(t, pool, testdb.Post{
			AuthorID: s.author, Title: fmt.Sprintf("글 %d", i+1), Body: "본문", ViewCount: views[i],
			CreatedAt: baseTime.Add(time.Duration(i+1) * time.Minute),
		})
		for range comments[i] {
			testdb.InsertComment(t, pool, s.p[i], s.author, false)
		}
	}
	for range 5 {
		testdb.InsertComment(t, pool, s.p[2], s.author, true)
	}
	deletedAt := baseTime.Add(time.Hour)
	deleted := testdb.InsertPost(t, pool, testdb.Post{
		AuthorID: s.author, Title: "삭제된 글", Body: "본문", ViewCount: 999,
		CreatedAt: baseTime.Add(10 * time.Minute), DeletedAt: &deletedAt,
	})
	for range 9 {
		testdb.InsertComment(t, pool, deleted, s.author, false)
	}
	return s
}

func TestListPosts_SortLatest(t *testing.T) {
	ts, pool := newTestServer(t)
	s := seedSortPosts(t, pool)
	// 5번 글과 작성 시각이 같은 글. ID가 더 크므로 먼저 온다.
	same := testdb.InsertPost(t, pool, testdb.Post{
		AuthorID: s.author, Title: "같은 시각 글", Body: "본문", CreatedAt: baseTime.Add(5 * time.Minute),
	})

	want := []int64{same, s.p[4], s.p[3], s.p[2], s.p[1], s.p[0]}
	for _, path := range []string{"/posts", postsPath("sort", "latest")} {
		got := listPage(t, ts, path)
		if !slices.Equal(itemIDs(got.Items), want) || got.TotalPages != 1 {
			t.Errorf("ListPosts(%s) ids, totalPages = %v, %d, want %v, 1", path, itemIDs(got.Items), got.TotalPages, want)
		}
	}
}

func TestListPosts_SortViews(t *testing.T) {
	ts, pool := newTestServer(t)
	s := seedSortPosts(t, pool)

	got := listPage(t, ts, postsPath("sort", "views"))
	// 조회수가 같은 4번과 3번은 최신순이다.
	want := []int64{s.p[0], s.p[3], s.p[2], s.p[1], s.p[4]}
	if !slices.Equal(itemIDs(got.Items), want) {
		t.Errorf("ListPosts(sort=views) ids = %v, want %v", itemIDs(got.Items), want)
	}
	var views []int
	for _, item := range got.Items {
		views = append(views, item.ViewCount)
	}
	if wantViews := []int{50, 30, 30, 10, 0}; !slices.Equal(views, wantViews) {
		t.Errorf("ListPosts(sort=views) viewCounts = %v, want %v", views, wantViews)
	}
}

func TestListPosts_SortComments(t *testing.T) {
	ts, pool := newTestServer(t)
	s := seedSortPosts(t, pool)

	got := listPage(t, ts, postsPath("sort", "comments"))
	// 3번 글은 삭제된 댓글만 있어 0개다. 댓글 수가 같은 5번과 3번은 최신순이다.
	want := []int64{s.p[1], s.p[3], s.p[0], s.p[4], s.p[2]}
	if !slices.Equal(itemIDs(got.Items), want) {
		t.Errorf("ListPosts(sort=comments) ids = %v, want %v", itemIDs(got.Items), want)
	}
	var counts []int
	for _, item := range got.Items {
		counts = append(counts, item.CommentCount)
	}
	if wantCounts := []int{3, 2, 1, 0, 0}; !slices.Equal(counts, wantCounts) {
		t.Errorf("ListPosts(sort=comments) commentCounts = %v, want %v", counts, wantCounts)
	}
}

func TestListPosts_SortWithSearchAndPaging(t *testing.T) {
	ts, pool := newTestServer(t)
	author := testdb.InsertMember(t, pool, "작성자1")
	// 검색에 맞는 글 21개. 오래된 글일수록 댓글이 많아 댓글순은 최신순의 반대다.
	var matched []int64 // 오래된 순
	for i := 1; i <= 21; i++ {
		id := insertPostAt(t, pool, author, i, fmt.Sprintf("모임 %d", i), "본문")
		for range 22 - i {
			testdb.InsertComment(t, pool, id, author, false)
		}
		matched = append(matched, id)
	}
	// 맞지 않는 글과 삭제된 맞는 글은 댓글이 더 많아도 빠진다.
	for i := 1; i <= 2; i++ {
		id := insertPostAt(t, pool, author, 30+i, fmt.Sprintf("기타 %d", i), "본문")
		for range 30 {
			testdb.InsertComment(t, pool, id, author, false)
		}
	}
	deletedAt := baseTime.Add(time.Hour)
	deleted := testdb.InsertPost(t, pool, testdb.Post{
		AuthorID: author, Title: "모임 삭제됨", Body: "본문",
		CreatedAt: baseTime.Add(40 * time.Minute), DeletedAt: &deletedAt,
	})
	for range 30 {
		testdb.InsertComment(t, pool, deleted, author, false)
	}

	page1 := listPage(t, ts, postsPath("field", "title", "q", "모임", "sort", "comments"))
	page2 := listPage(t, ts, postsPath("field", "title", "q", "모임", "sort", "comments", "page", "2"))
	if len(page1.Items) != 20 || len(page2.Items) != 1 {
		t.Errorf("ListPosts(sort=comments) len(page1), len(page2) = %d, %d, want 20, 1", len(page1.Items), len(page2.Items))
	}
	if page1.TotalPages != 2 || page2.TotalPages != 2 {
		t.Errorf("ListPosts(sort=comments) totalPages = %d, %d, want 2, 2", page1.TotalPages, page2.TotalPages)
	}
	got := append(itemIDs(page1.Items), itemIDs(page2.Items)...)
	if !slices.Equal(got, matched) {
		t.Errorf("ListPosts(sort=comments) ids of page 1 and 2 = %v, want %v", got, matched)
	}
	var counts []int
	for _, item := range append(page1.Items, page2.Items...) {
		counts = append(counts, item.CommentCount)
	}
	if !slices.IsSortedFunc(counts, func(a, b int) int { return b - a }) {
		t.Errorf("ListPosts(sort=comments) commentCounts = %v, want descending", counts)
	}
}

func TestListPosts_InvalidSort(t *testing.T) {
	ts, pool := newTestServer(t)
	seedSortPosts(t, pool)

	for _, path := range []string{
		postsPath("sort", "popular"),
		postsPath("sort", ""),
		postsPath("sort", "VIEWS"),
		postsPath("field", "title", "q", "글", "sort", "popular"),
	} {
		var got api.Error
		if code := get(t, ts, path, &got); code != http.StatusBadRequest {
			t.Errorf("ListPosts(%s) status = %d, want %d", path, code, http.StatusBadRequest)
		}
		if got.Message == "" {
			t.Errorf("ListPosts(%s) body has no Error message", path)
		}
	}
}

func TestGetPost_IncrementsViewCount(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID := testdb.InsertMember(t, pool, "작성자1")
	p := testdb.Post{AuthorID: authorID, Title: "제목", Body: "첫 줄\n둘째 줄", ViewCount: 10, CreatedAt: baseTime}
	id := testdb.InsertPost(t, pool, p)

	var got api.PostDetail
	if code := get(t, ts, fmt.Sprintf("/posts/%d", id), &got); code != http.StatusOK {
		t.Fatalf("GetPost(%d) status = %d, want %d", id, code, http.StatusOK)
	}
	if got.CreatedAt.Location() != time.UTC {
		t.Errorf("GetPost(%d).createdAt = %v, want UTC", id, got.CreatedAt)
	}
	want := api.PostDetail{Id: id, Title: p.Title, Body: p.Body, AuthorNickname: "작성자1", CreatedAt: baseTime, ViewCount: 11}
	if !got.CreatedAt.Equal(want.CreatedAt) {
		t.Errorf("GetPost(%d).createdAt = %v, want %v", id, got.CreatedAt, want.CreatedAt)
	}
	got.CreatedAt = want.CreatedAt
	if got.UpdatedAt != nil {
		t.Errorf("GetPost(%d).updatedAt = %v, want nil", id, got.UpdatedAt)
	}
	got.UpdatedAt = nil
	if got != want {
		t.Errorf("GetPost(%d) = %+v, want %+v", id, got, want)
	}
	if n := testdb.ViewCount(t, pool, id); n != 11 {
		t.Errorf("view_count after GetPost(%d) = %d, want 11", id, n)
	}
}

func TestGetPost_ConcurrentViews(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID := testdb.InsertMember(t, pool, "작성자1")
	id := testdb.InsertPost(t, pool, testdb.Post{AuthorID: authorID, Title: "제목", Body: "본문"})

	const n = 10
	codes := make(chan int, n)
	for range n {
		go func() {
			res, err := http.Get(fmt.Sprintf("%s/posts/%d", ts.URL, id))
			if err != nil {
				codes <- 0
				return
			}
			_ = res.Body.Close()
			codes <- res.StatusCode
		}()
	}
	for range n {
		if code := <-codes; code != http.StatusOK {
			t.Errorf("GetPost(%d) status = %d, want %d", id, code, http.StatusOK)
		}
	}
	if got := testdb.ViewCount(t, pool, id); got != n {
		t.Errorf("view_count after %d concurrent GetPost(%d) = %d, want %d", n, id, got, n)
	}
}

func TestGetPost_Edited(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID := testdb.InsertMember(t, pool, "작성자1")
	updatedAt := baseTime.Add(time.Hour)
	edited := testdb.InsertPost(t, pool, testdb.Post{AuthorID: authorID, Title: "수정된 글", Body: "본문", CreatedAt: baseTime, UpdatedAt: &updatedAt})
	notEdited := testdb.InsertPost(t, pool, testdb.Post{AuthorID: authorID, Title: "그대로인 글", Body: "본문", CreatedAt: baseTime})

	var got api.PostDetail
	if code := get(t, ts, fmt.Sprintf("/posts/%d", edited), &got); code != http.StatusOK {
		t.Fatalf("GetPost(%d) status = %d, want %d", edited, code, http.StatusOK)
	}
	if got.UpdatedAt == nil || !got.UpdatedAt.Equal(updatedAt) || got.UpdatedAt.Location() != time.UTC {
		t.Errorf("GetPost(%d).updatedAt = %v, want %v in UTC", edited, got.UpdatedAt, updatedAt)
	}

	// 수정된 적 없는 글은 응답에 updatedAt 필드가 없다.
	var raw map[string]any
	if code := get(t, ts, fmt.Sprintf("/posts/%d", notEdited), &raw); code != http.StatusOK {
		t.Fatalf("GetPost(%d) status = %d, want %d", notEdited, code, http.StatusOK)
	}
	if v, ok := raw["updatedAt"]; ok {
		t.Errorf("GetPost(%d) has updatedAt = %v, want no field", notEdited, v)
	}
}

func TestGetPost_Deleted(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID := testdb.InsertMember(t, pool, "작성자1")
	deletedAt := baseTime.Add(time.Hour)
	id := testdb.InsertPost(t, pool, testdb.Post{AuthorID: authorID, Title: "삭제된 글", Body: "본문", ViewCount: 5, DeletedAt: &deletedAt})

	var got api.Error
	if code := get(t, ts, fmt.Sprintf("/posts/%d", id), &got); code != http.StatusNotFound {
		t.Errorf("GetPost(%d) status = %d, want %d", id, code, http.StatusNotFound)
	}
	if got.Message == "" {
		t.Errorf("GetPost(%d) body has no Error message", id)
	}
	if n := testdb.ViewCount(t, pool, id); n != 5 {
		t.Errorf("view_count after GetPost(%d) of deleted post = %d, want 5", id, n)
	}
}

func TestGetPost_NotFound(t *testing.T) {
	ts, _ := newTestServer(t)

	var got api.Error
	if code := get(t, ts, "/posts/999", &got); code != http.StatusNotFound {
		t.Errorf("GetPost(999) status = %d, want %d", code, http.StatusNotFound)
	}
	if got.Message == "" {
		t.Errorf("GetPost(999) body has no Error message")
	}
}

func TestGetPost_InvalidID(t *testing.T) {
	ts, _ := newTestServer(t)

	var got api.Error
	if code := get(t, ts, "/posts/abc", &got); code != http.StatusBadRequest {
		t.Errorf("GetPost(abc) status = %d, want %d", code, http.StatusBadRequest)
	}
	if got.Message == "" {
		t.Errorf("GetPost(abc) body has no Error message")
	}
}

// storedPost는 DB에 저장된 게시글의 작성 결과다.
type storedPost struct {
	authorID         int64
	title, body      string
	viewCount        int
	updated, deleted bool
}

func readStoredPost(t *testing.T, pool *pgxpool.Pool, id int64) storedPost {
	t.Helper()
	var p storedPost
	err := pool.QueryRow(context.Background(),
		"SELECT author_id, title, body, view_count, updated_at IS NOT NULL, deleted_at IS NOT NULL FROM posts WHERE id = $1", id,
	).Scan(&p.authorID, &p.title, &p.body, &p.viewCount, &p.updated, &p.deleted)
	if err != nil {
		t.Fatalf("read post %d: %v", id, err)
	}
	return p
}

func countPosts(t *testing.T, pool *pgxpool.Pool) int {
	t.Helper()
	var n int
	if err := pool.QueryRow(context.Background(), "SELECT count(*) FROM posts").Scan(&n); err != nil {
		t.Fatalf("count posts: %v", err)
	}
	return n
}

// loggedIn은 회원 한 명과 그 회원의 유효한 세션을 넣고, 회원 ID와 세션 ID를 돌려준다.
func loggedIn(t *testing.T, pool *pgxpool.Pool, nickname string) (memberID int64, sessionID string) {
	t.Helper()
	memberID = testdb.InsertMember(t, pool, nickname)
	return memberID, testdb.InsertSession(t, pool, memberID, time.Now().Add(time.Hour))
}

func TestCreatePost_Success(t *testing.T) {
	ts, pool := newTestServer(t)
	seedPosts(t, pool, 1)
	memberID, sessionID := loggedIn(t, pool, "푸른고래")

	var created api.CreatedPost
	res := send(t, ts, http.MethodPost, "/posts",
		api.CreatePostRequest{Title: "  제목  ", Body: "\n 첫 줄\n둘째 줄 "}, testOrigin, sessionID, &created)
	if res.StatusCode != http.StatusCreated {
		t.Fatalf("CreatePost() status = %d, want %d", res.StatusCode, http.StatusCreated)
	}
	got := readStoredPost(t, pool, created.Id)
	want := storedPost{authorID: memberID, title: "제목", body: "\n 첫 줄\n둘째 줄 "}
	if got != want {
		t.Errorf("CreatePost() stored %+v, want %+v", got, want)
	}

	var page api.PostPage
	if code := get(t, ts, "/posts", &page); code != http.StatusOK {
		t.Fatalf("ListPosts() status = %d, want %d", code, http.StatusOK)
	}
	if len(page.Items) != 2 || page.Items[0].Id != created.Id {
		t.Errorf("ListPosts() items = %+v, want new post %d first of 2", page.Items, created.Id)
	}

	// 관리자도 쓸 수 있고(CB-D-004), 최대 길이는 받는다.
	adminID, adminSession := loggedIn(t, pool, "관리자")
	if _, err := pool.Exec(context.Background(), "UPDATE members SET role = 'admin' WHERE id = $1", adminID); err != nil {
		t.Fatalf("make admin: %v", err)
	}

	tests := []struct {
		name      string
		sessionID string
		body      api.CreatePostRequest
	}{
		{"admin", adminSession, api.CreatePostRequest{Title: "제목", Body: "본문"}},
		{"title 50 chars", sessionID, api.CreatePostRequest{Title: strings.Repeat("가", 50), Body: "본문"}},
		{"body 5000 chars", sessionID, api.CreatePostRequest{Title: "제목", Body: strings.Repeat("가", 5000)}},
		// 코드 포인트 50, UTF-16 길이 100.
		{"emoji title 50 code points", sessionID, api.CreatePostRequest{Title: strings.Repeat("🏔", 50), Body: "본문"}},
	}
	for _, tt := range tests {
		var created api.CreatedPost
		res := send(t, ts, http.MethodPost, "/posts", tt.body, testOrigin, tt.sessionID, &created)
		if res.StatusCode != http.StatusCreated {
			t.Errorf("CreatePost(%s) status = %d, want %d", tt.name, res.StatusCode, http.StatusCreated)
			continue
		}
		if got := readStoredPost(t, pool, created.Id); got.title != tt.body.Title || got.body != tt.body.Body {
			t.Errorf("CreatePost(%s) stored title %q body len %d, want as sent", tt.name, got.title, len(got.body))
		}
	}
}

func TestCreatePost_InvalidInput(t *testing.T) {
	ts, pool := newTestServer(t)
	_, sessionID := loggedIn(t, pool, "푸른고래")

	title, body := api.Title, api.Body
	tests := []struct {
		name string
		body any
		want []api.FieldErrorField
	}{
		{"empty title", api.CreatePostRequest{Title: "", Body: "본문"}, []api.FieldErrorField{title}},
		{"spaces title", api.CreatePostRequest{Title: "  ", Body: "본문"}, []api.FieldErrorField{title}},
		{"tab newline title", api.CreatePostRequest{Title: "\t\n", Body: "본문"}, []api.FieldErrorField{title}},
		{"ideographic space title", api.CreatePostRequest{Title: "　", Body: "본문"}, []api.FieldErrorField{title}},
		{"title 51 chars after trim", api.CreatePostRequest{Title: " " + strings.Repeat("가", 51) + " ", Body: "본문"}, []api.FieldErrorField{title}},
		{"title 51 chars", api.CreatePostRequest{Title: strings.Repeat("가", 51), Body: "본문"}, []api.FieldErrorField{title}},
		{"empty body", api.CreatePostRequest{Title: "제목", Body: ""}, []api.FieldErrorField{body}},
		{"newlines body", api.CreatePostRequest{Title: "제목", Body: "\n\n"}, []api.FieldErrorField{body}},
		{"body 5001 chars", api.CreatePostRequest{Title: "제목", Body: strings.Repeat("가", 5001)}, []api.FieldErrorField{body}},
		{"both empty", api.CreatePostRequest{}, []api.FieldErrorField{title, body}},
		{"NUL in both", api.CreatePostRequest{Title: "제\x00목", Body: "본\x00문"}, []api.FieldErrorField{title, body}},
		// 빠진 칸은 빈 값으로 디코드된다(tasks.md T007 메모).
		{"missing fields", map[string]string{}, []api.FieldErrorField{title, body}},
	}
	for _, tt := range tests {
		var e api.Error
		res := send(t, ts, http.MethodPost, "/posts", tt.body, testOrigin, sessionID, &e)
		if res.StatusCode != http.StatusBadRequest {
			t.Errorf("CreatePost(%s) status = %d, want %d", tt.name, res.StatusCode, http.StatusBadRequest)
			continue
		}
		var got []api.FieldErrorField
		for _, f := range fieldsOf(e) {
			if f.Reason != api.Invalid {
				t.Errorf("CreatePost(%s) field %s reason = %s, want %s", tt.name, f.Field, f.Reason, api.Invalid)
			}
			got = append(got, f.Field)
		}
		if !slices.Equal(got, tt.want) {
			t.Errorf("CreatePost(%s) fields = %v, want %v", tt.name, got, tt.want)
		}
	}
	if n := countPosts(t, pool); n != 0 {
		t.Errorf("posts count after invalid CreatePost = %d, want 0", n)
	}
}

func TestCreatePost_Unauthenticated(t *testing.T) {
	ts, pool := newTestServer(t)
	memberID, sessionID := loggedIn(t, pool, "푸른고래")
	expired := testdb.InsertSession(t, pool, memberID, time.Now().Add(-time.Second))
	valid := api.CreatePostRequest{Title: "제목", Body: "본문"}

	tests := []struct {
		name      string
		sessionID string
		body      any
	}{
		{"no cookie", "", valid},
		{"unknown session", "unknown-session-id", valid},
		{"expired session", expired, valid},
		// 로그인 확인이 입력값 검사보다 먼저다(plan.md 3절 "응답").
		{"no cookie, invalid input", "", api.CreatePostRequest{}},
		{"no cookie, missing fields", "", map[string]string{}},
	}
	for _, tt := range tests {
		var e api.Error
		res := send(t, ts, http.MethodPost, "/posts", tt.body, testOrigin, tt.sessionID, &e)
		if res.StatusCode != http.StatusUnauthorized {
			t.Errorf("CreatePost(%s) status = %d, want %d", tt.name, res.StatusCode, http.StatusUnauthorized)
		}
		if e.Message == "" {
			t.Errorf("CreatePost(%s) body has no Error message", tt.name)
		}
	}

	var e api.Error
	res := send(t, ts, http.MethodPost, "/posts", valid, "", sessionID, &e)
	if res.StatusCode != http.StatusForbidden {
		t.Errorf("CreatePost(no Origin) status = %d, want %d", res.StatusCode, http.StatusForbidden)
	}
	if n := countPosts(t, pool); n != 0 {
		t.Errorf("posts count after rejected CreatePost = %d, want 0", n)
	}
}

// postPath는 게시글 상세, 수정, 삭제 경로다.
func postPath(id int64) string {
	return fmt.Sprintf("/posts/%d", id)
}

// getPostAs는 sessionID(비어 있으면 쿠키 없음)로 상세를 읽고 상태 코드와 상세를 돌려준다.
func getPostAs(t *testing.T, ts *httptest.Server, id int64, sessionID string) (int, api.PostDetail) {
	t.Helper()
	var got api.PostDetail
	res := send(t, ts, http.MethodGet, postPath(id), nil, "", sessionID, &got)
	return res.StatusCode, got
}

// managedPosts는 게시글 관리 테스트의 데이터다. 회원 A, B와 관리자, A의 글과 관리자의 글.
type managedPosts struct {
	aID, adminID                     int64
	aSession, bSession, adminSession string
	expiredSession                   string
	aPost, adminPost                 int64
}

func seedManagedPosts(t *testing.T, pool *pgxpool.Pool) managedPosts {
	t.Helper()
	var m managedPosts
	m.aID, m.aSession = loggedIn(t, pool, "회원A")
	_, m.bSession = loggedIn(t, pool, "회원B")
	m.adminID, m.adminSession = loggedInAdmin(t, pool, "관리자")
	m.expiredSession = testdb.InsertSession(t, pool, m.aID, time.Now().Add(-time.Second))
	m.aPost = testdb.InsertPost(t, pool, testdb.Post{AuthorID: m.aID, Title: "A의 글", Body: "A의 본문", ViewCount: 3, CreatedAt: baseTime})
	m.adminPost = testdb.InsertPost(t, pool, testdb.Post{AuthorID: m.adminID, Title: "관리자의 글", Body: "관리자의 본문", CreatedAt: baseTime})
	return m
}

func TestGetPost_Permissions(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)

	tests := []struct {
		name                 string
		postID               int64
		sessionID            string
		wantEdit, wantDelete bool
	}{
		{"author", m.aPost, m.aSession, true, true},
		{"other member", m.aPost, m.bSession, false, false},
		{"admin, other's post", m.aPost, m.adminSession, false, true},
		{"admin, own post", m.adminPost, m.adminSession, true, true},
		{"no cookie", m.aPost, "", false, false},
		{"expired session", m.aPost, m.expiredSession, false, false},
	}
	for _, tt := range tests {
		before := testdb.ViewCount(t, pool, tt.postID)
		code, got := getPostAs(t, ts, tt.postID, tt.sessionID)
		if code != http.StatusOK {
			t.Errorf("GetPost(%s) status = %d, want %d", tt.name, code, http.StatusOK)
			continue
		}
		if got.CanEdit != tt.wantEdit || got.CanDelete != tt.wantDelete {
			t.Errorf("GetPost(%s) canEdit, canDelete = %v, %v, want %v, %v", tt.name, got.CanEdit, got.CanDelete, tt.wantEdit, tt.wantDelete)
		}
		if got.ViewCount != before+1 {
			t.Errorf("GetPost(%s) viewCount = %d, want %d", tt.name, got.ViewCount, before+1)
		}
	}
}

// getPostForEdit는 sessionID로 수정용 읽기를 하고 응답을 돌려준다. out에 본문을 읽는다.
func getPostForEdit(t *testing.T, ts *httptest.Server, path, sessionID string, out any) int {
	t.Helper()
	return send(t, ts, http.MethodGet, path+"/edit", nil, "", sessionID, out).StatusCode
}

func TestGetPostForEdit_Author(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)

	tests := []struct {
		name      string
		postID    int64
		sessionID string
		want      api.PostEditSource
	}{
		{"author", m.aPost, m.aSession, api.PostEditSource{Title: "A의 글", Body: "A의 본문"}},
		// 관리자도 자기 글은 회원과 같다(CB-D-004).
		{"admin, own post", m.adminPost, m.adminSession, api.PostEditSource{Title: "관리자의 글", Body: "관리자의 본문"}},
	}
	for _, tt := range tests {
		before := testdb.ViewCount(t, pool, tt.postID)
		var got api.PostEditSource
		if code := getPostForEdit(t, ts, postPath(tt.postID), tt.sessionID, &got); code != http.StatusOK {
			t.Errorf("GetPostForEdit(%s) status = %d, want %d", tt.name, code, http.StatusOK)
			continue
		}
		if got != tt.want {
			t.Errorf("GetPostForEdit(%s) = %+v, want %+v", tt.name, got, tt.want)
		}
		if n := testdb.ViewCount(t, pool, tt.postID); n != before {
			t.Errorf("GetPostForEdit(%s) view_count = %d, want %d (unchanged)", tt.name, n, before)
		}
	}
}

func TestGetPostForEdit_Forbidden(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	deleted := time.Now()
	deletedPost := testdb.InsertPost(t, pool, testdb.Post{AuthorID: m.aID, Title: "삭제된 글", Body: "본문", DeletedAt: &deleted})

	tests := []struct {
		name      string
		path      string
		sessionID string
		want      int
	}{
		{"other member", postPath(m.aPost), m.bSession, http.StatusForbidden},
		{"admin, other's post", postPath(m.aPost), m.adminSession, http.StatusForbidden},
		{"no cookie", postPath(m.aPost), "", http.StatusUnauthorized},
		{"expired session", postPath(m.aPost), m.expiredSession, http.StatusUnauthorized},
		{"no post", postPath(9999), m.aSession, http.StatusNotFound},
		{"deleted post", postPath(deletedPost), m.aSession, http.StatusNotFound},
		{"non-integer id", "/posts/abc", m.aSession, http.StatusBadRequest},
	}
	for _, tt := range tests {
		var e api.Error
		if code := getPostForEdit(t, ts, tt.path, tt.sessionID, &e); code != tt.want || e.Message == "" {
			t.Errorf("GetPostForEdit(%s) status = %d, want %d with Error", tt.name, code, tt.want)
		}
	}
}

// updatePost는 sessionID와 origin으로 게시글을 수정하고 응답을 돌려준다. 오류면 out에 Error를 읽는다.
func updatePost(t *testing.T, ts *httptest.Server, path string, body any, origin, sessionID string, out *api.Error) *http.Response {
	t.Helper()
	var o any
	if out != nil {
		o = out
	}
	return send(t, ts, http.MethodPut, path, body, origin, sessionID, o)
}

func TestUpdatePost_Success(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	before := testdb.ReadPost(t, pool, m.aPost)

	req := api.UpdatePostRequest{Title: "  새 제목  ", Body: "\n 첫 줄\n둘째 줄 "}
	if res := updatePost(t, ts, postPath(m.aPost), req, testOrigin, m.aSession, nil); res.StatusCode != http.StatusNoContent {
		t.Fatalf("UpdatePost() status = %d, want %d", res.StatusCode, http.StatusNoContent)
	}
	got := testdb.ReadPost(t, pool, m.aPost)
	if got.Title != "새 제목" || got.Body != req.Body {
		t.Errorf("UpdatePost() stored title %q body %q, want %q %q", got.Title, got.Body, "새 제목", req.Body)
	}
	if got.UpdatedAt == nil {
		t.Errorf("UpdatePost() stored updated_at = nil, want set")
	}
	if got.AuthorID != before.AuthorID || !got.CreatedAt.Equal(before.CreatedAt) || got.ViewCount != before.ViewCount || got.DeletedAt != nil {
		t.Errorf("UpdatePost() stored %+v, want author, created_at, view_count of %+v and not deleted", got, before)
	}

	code, detail := getPostAs(t, ts, m.aPost, "")
	if code != http.StatusOK || detail.Title != "새 제목" || detail.Body != req.Body || detail.UpdatedAt == nil || !detail.UpdatedAt.Equal(*got.UpdatedAt) {
		t.Errorf("GetPost() after update = %d %+v, want new title, body and updatedAt %v", code, detail, got.UpdatedAt)
	}

	// 같은 값으로 다시 저장해도 수정 시각을 기록한다(사용자 결정, data-model.md Post.updatedAt).
	first := *got.UpdatedAt
	if res := updatePost(t, ts, postPath(m.aPost), api.UpdatePostRequest{Title: "새 제목", Body: req.Body}, testOrigin, m.aSession, nil); res.StatusCode != http.StatusNoContent {
		t.Fatalf("UpdatePost(same values) status = %d, want %d", res.StatusCode, http.StatusNoContent)
	}
	if again := testdb.ReadPost(t, pool, m.aPost); again.UpdatedAt == nil || !again.UpdatedAt.After(first) {
		t.Errorf("UpdatePost(same values) updated_at = %v, want after %v", again.UpdatedAt, first)
	}

	tests := []struct {
		name      string
		postID    int64
		sessionID string
		body      api.UpdatePostRequest
	}{
		{"title 50 chars", m.aPost, m.aSession, api.UpdatePostRequest{Title: strings.Repeat("가", 50), Body: "본문"}},
		// 코드 포인트 5,000, UTF-16 길이는 더 길다.
		{"emoji body 5000 code points", m.aPost, m.aSession, api.UpdatePostRequest{Title: "제목", Body: strings.Repeat("🏔", 2500) + strings.Repeat("가", 2500)}},
		// 관리자도 자기 글은 수정한다(CB-D-004).
		{"admin, own post", m.adminPost, m.adminSession, api.UpdatePostRequest{Title: "관리자 새 제목", Body: "관리자 새 본문"}},
	}
	for _, tt := range tests {
		if res := updatePost(t, ts, postPath(tt.postID), tt.body, testOrigin, tt.sessionID, nil); res.StatusCode != http.StatusNoContent {
			t.Errorf("UpdatePost(%s) status = %d, want %d", tt.name, res.StatusCode, http.StatusNoContent)
			continue
		}
		if got := testdb.ReadPost(t, pool, tt.postID); got.Title != tt.body.Title || got.Body != tt.body.Body {
			t.Errorf("UpdatePost(%s) stored title %q body len %d, want as sent", tt.name, got.Title, len(got.Body))
		}
	}
}

func TestUpdatePost_InvalidInput(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	before := testdb.ReadPost(t, pool, m.aPost)

	title, body := api.Title, api.Body
	tests := []struct {
		name string
		body any
		want []api.FieldErrorField
	}{
		{"empty title", api.UpdatePostRequest{Title: "", Body: "본문"}, []api.FieldErrorField{title}},
		{"spaces title", api.UpdatePostRequest{Title: "  ", Body: "본문"}, []api.FieldErrorField{title}},
		{"ideographic space title", api.UpdatePostRequest{Title: "　", Body: "본문"}, []api.FieldErrorField{title}},
		{"title 51 chars", api.UpdatePostRequest{Title: strings.Repeat("가", 51), Body: "본문"}, []api.FieldErrorField{title}},
		{"spaces body", api.UpdatePostRequest{Title: "제목", Body: " \n "}, []api.FieldErrorField{body}},
		{"ideographic space body", api.UpdatePostRequest{Title: "제목", Body: "　"}, []api.FieldErrorField{body}},
		{"body 5001 chars", api.UpdatePostRequest{Title: "제목", Body: strings.Repeat("가", 5001)}, []api.FieldErrorField{body}},
		{"both invalid", api.UpdatePostRequest{Title: " ", Body: ""}, []api.FieldErrorField{title, body}},
		{"NUL in both", api.UpdatePostRequest{Title: "제\x00목", Body: "본\x00문"}, []api.FieldErrorField{title, body}},
	}
	for _, tt := range tests {
		var e api.Error
		res := updatePost(t, ts, postPath(m.aPost), tt.body, testOrigin, m.aSession, &e)
		if res.StatusCode != http.StatusBadRequest {
			t.Errorf("UpdatePost(%s) status = %d, want %d", tt.name, res.StatusCode, http.StatusBadRequest)
			continue
		}
		var got []api.FieldErrorField
		for _, f := range fieldsOf(e) {
			if f.Reason != api.Invalid {
				t.Errorf("UpdatePost(%s) field %s reason = %s, want %s", tt.name, f.Field, f.Reason, api.Invalid)
			}
			got = append(got, f.Field)
		}
		if !slices.Equal(got, tt.want) {
			t.Errorf("UpdatePost(%s) fields = %v, want %v", tt.name, got, tt.want)
		}
	}
	if got := testdb.ReadPost(t, pool, m.aPost); !samePost(got, before) {
		t.Errorf("post after invalid UpdatePost = %+v, want unchanged %+v", got, before)
	}
}

func TestUpdatePost_Forbidden(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	before := testdb.ReadPost(t, pool, m.aPost)

	tests := []struct {
		name      string
		sessionID string
		body      api.UpdatePostRequest
	}{
		{"other member", m.bSession, api.UpdatePostRequest{Title: "제목", Body: "본문"}},
		{"admin", m.adminSession, api.UpdatePostRequest{Title: "제목", Body: "본문"}},
		// 권한 확인이 입력값 검사보다 먼저다(plan.md 3절 "검사 순서와 응답").
		{"other member, invalid input", m.bSession, api.UpdatePostRequest{}},
		{"admin, invalid input", m.adminSession, api.UpdatePostRequest{}},
	}
	for _, tt := range tests {
		var e api.Error
		if res := updatePost(t, ts, postPath(m.aPost), tt.body, testOrigin, tt.sessionID, &e); res.StatusCode != http.StatusForbidden || e.Message == "" {
			t.Errorf("UpdatePost(%s) status = %d, want %d with Error", tt.name, res.StatusCode, http.StatusForbidden)
		}
	}
	if got := testdb.ReadPost(t, pool, m.aPost); !samePost(got, before) {
		t.Errorf("post after forbidden UpdatePost = %+v, want unchanged %+v", got, before)
	}
}

func TestUpdatePost_Unauthenticated(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	before := testdb.ReadPost(t, pool, m.aPost)
	valid := api.UpdatePostRequest{Title: "제목", Body: "본문"}

	tests := []struct {
		name              string
		origin, sessionID string
		body              api.UpdatePostRequest
		want              int
	}{
		{"no cookie", testOrigin, "", valid, http.StatusUnauthorized},
		{"expired session", testOrigin, m.expiredSession, valid, http.StatusUnauthorized},
		// 로그인 확인이 입력값 검사보다 먼저다.
		{"no cookie, invalid input", testOrigin, "", api.UpdatePostRequest{}, http.StatusUnauthorized},
		{"no Origin", "", m.aSession, valid, http.StatusForbidden},
	}
	for _, tt := range tests {
		var e api.Error
		if res := updatePost(t, ts, postPath(m.aPost), tt.body, tt.origin, tt.sessionID, &e); res.StatusCode != tt.want || e.Message == "" {
			t.Errorf("UpdatePost(%s) status = %d, want %d with Error", tt.name, res.StatusCode, tt.want)
		}
	}
	if got := testdb.ReadPost(t, pool, m.aPost); !samePost(got, before) {
		t.Errorf("post after rejected UpdatePost = %+v, want unchanged %+v", got, before)
	}
}

func TestUpdatePost_NotFound(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	deleted := time.Now()
	deletedPost := testdb.InsertPost(t, pool, testdb.Post{AuthorID: m.aID, Title: "삭제된 글", Body: "본문", DeletedAt: &deleted})
	valid := api.UpdatePostRequest{Title: "제목", Body: "본문"}

	for _, id := range []int64{9999, deletedPost} {
		var e api.Error
		if res := updatePost(t, ts, postPath(id), valid, testOrigin, m.aSession, &e); res.StatusCode != http.StatusNotFound || e.Message == "" {
			t.Errorf("UpdatePost(post %d) status = %d, want %d with Error", id, res.StatusCode, http.StatusNotFound)
		}
	}
	if got := testdb.ReadPost(t, pool, deletedPost); got.UpdatedAt != nil || got.Title != "삭제된 글" {
		t.Errorf("deleted post after UpdatePost = %+v, want unchanged", got)
	}
}

// samePost는 저장된 게시글 두 행의 값이 모두 같은지 본다.
func samePost(a, b testdb.PostRow) bool {
	sameTime := func(x, y *time.Time) bool { return (x == nil && y == nil) || (x != nil && y != nil && x.Equal(*y)) }
	return a.AuthorID == b.AuthorID && a.Title == b.Title && a.Body == b.Body && a.ViewCount == b.ViewCount &&
		a.CreatedAt.Equal(b.CreatedAt) && sameTime(a.UpdatedAt, b.UpdatedAt) && sameTime(a.DeletedAt, b.DeletedAt)
}

// deletePost는 sessionID와 origin으로 게시글을 지우고 응답을 돌려준다. 오류면 out에 Error를 읽는다.
func deletePost(t *testing.T, ts *httptest.Server, path, origin, sessionID string, out *api.Error) *http.Response {
	t.Helper()
	var o any
	if out != nil {
		o = out
	}
	return send(t, ts, http.MethodDelete, path, nil, origin, sessionID, o)
}

// threeComments는 게시글에 댓글 셋(셋째는 이미 삭제됨)을 단다.
func threeComments(t *testing.T, pool *pgxpool.Pool, postID, authorID int64) (live1, live2, gone int64) {
	t.Helper()
	live1 = testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: authorID, Body: "댓글 1"})
	live2 = testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: authorID, Body: "댓글 2"})
	gone = testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: authorID, Body: "댓글 3", Deleted: true})
	return live1, live2, gone
}

func TestDeletePost_Author(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	live1, live2, gone := threeComments(t, pool, m.aPost, m.aID)
	goneAt := testdb.CommentDeletedAt(t, pool, gone)

	if res := deletePost(t, ts, postPath(m.aPost), testOrigin, m.aSession, nil); res.StatusCode != http.StatusNoContent {
		t.Fatalf("DeletePost() status = %d, want %d", res.StatusCode, http.StatusNoContent)
	}
	post := testdb.ReadPost(t, pool, m.aPost)
	if post.DeletedAt == nil {
		t.Fatalf("DeletePost() stored deleted_at = nil, want set")
	}
	for _, id := range []int64{live1, live2} {
		if at := testdb.CommentDeletedAt(t, pool, id); at == nil || !at.Equal(*post.DeletedAt) {
			t.Errorf("DeletePost() comment %d deleted_at = %v, want %v (same as post)", id, at, *post.DeletedAt)
		}
	}
	if at := testdb.CommentDeletedAt(t, pool, gone); at == nil || !at.Equal(*goneAt) {
		t.Errorf("DeletePost() already deleted comment %d deleted_at = %v, want unchanged %v", gone, at, goneAt)
	}
	if logs := testdb.AdminLogs(t, pool); len(logs) != 0 {
		t.Errorf("admin_logs after author DeletePost = %+v, want none", logs)
	}

	var page api.PostPage
	if code := get(t, ts, "/posts", &page); code != http.StatusOK {
		t.Fatalf("ListPosts() status = %d, want %d", code, http.StatusOK)
	}
	for _, p := range page.Items {
		if p.Id == m.aPost {
			t.Errorf("ListPosts() has deleted post %d", m.aPost)
		}
	}
	var e api.Error
	if code, _ := getPostAs(t, ts, m.aPost, m.aSession); code != http.StatusNotFound {
		t.Errorf("GetPost(deleted) status = %d, want %d", code, http.StatusNotFound)
	}
	if code, _ := listComments(t, ts, m.aPost, m.aSession); code != http.StatusNotFound {
		t.Errorf("ListComments(deleted post) status = %d, want %d", code, http.StatusNotFound)
	}
	if code := getPostForEdit(t, ts, postPath(m.aPost), m.aSession, &e); code != http.StatusNotFound {
		t.Errorf("GetPostForEdit(deleted) status = %d, want %d", code, http.StatusNotFound)
	}
	if res := updatePost(t, ts, postPath(m.aPost), api.UpdatePostRequest{Title: "제목", Body: "본문"}, testOrigin, m.aSession, &e); res.StatusCode != http.StatusNotFound {
		t.Errorf("UpdatePost(deleted) status = %d, want %d", res.StatusCode, http.StatusNotFound)
	}
	if res := deletePost(t, ts, postPath(m.aPost), testOrigin, m.aSession, &e); res.StatusCode != http.StatusNotFound || e.Message == "" {
		t.Errorf("DeletePost(again) status = %d, want %d with Error", res.StatusCode, http.StatusNotFound)
	}

	// 관리자가 자기 글을 지우면 운영 로그를 남기지 않는다(CB-D-024).
	if res := deletePost(t, ts, postPath(m.adminPost), testOrigin, m.adminSession, nil); res.StatusCode != http.StatusNoContent {
		t.Errorf("DeletePost(admin, own post) status = %d, want %d", res.StatusCode, http.StatusNoContent)
	}
	if logs := testdb.AdminLogs(t, pool); len(logs) != 0 {
		t.Errorf("admin_logs after admin deleted own post = %+v, want none", logs)
	}
}

func TestDeletePost_Admin(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	live1, live2, _ := threeComments(t, pool, m.aPost, m.aID)

	if res := deletePost(t, ts, postPath(m.aPost), testOrigin, m.adminSession, nil); res.StatusCode != http.StatusNoContent {
		t.Fatalf("DeletePost(admin) status = %d, want %d", res.StatusCode, http.StatusNoContent)
	}
	if testdb.ReadPost(t, pool, m.aPost).DeletedAt == nil {
		t.Errorf("DeletePost(admin) post deleted_at = nil, want set")
	}
	for _, id := range []int64{live1, live2} {
		if testdb.CommentDeletedAt(t, pool, id) == nil {
			t.Errorf("DeletePost(admin) comment %d deleted_at = nil, want set", id)
		}
	}
	// 함께 지운 댓글의 행은 없고, 게시글 삭제 한 행만 있다.
	want := []testdb.AdminLog{{AdminID: m.adminID, Action: "delete_post", PostID: m.aPost}}
	if logs := testdb.AdminLogs(t, pool); fmt.Sprint(logs) != fmt.Sprint(want) {
		t.Errorf("admin_logs = %+v, want %+v", logs, want)
	}
}

func TestDeletePost_Forbidden(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	live1, _, _ := threeComments(t, pool, m.aPost, m.aID)

	var e api.Error
	if res := deletePost(t, ts, postPath(m.aPost), testOrigin, m.bSession, &e); res.StatusCode != http.StatusForbidden || e.Message == "" {
		t.Errorf("DeletePost(other member) status = %d, want %d with Error", res.StatusCode, http.StatusForbidden)
	}
	if testdb.ReadPost(t, pool, m.aPost).DeletedAt != nil || testdb.CommentDeletedAt(t, pool, live1) != nil {
		t.Errorf("post or comment deleted after forbidden DeletePost, want unchanged")
	}
}

func TestDeletePost_NotFound(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)

	tests := []struct {
		name string
		path string
		want int
	}{
		{"no post", postPath(9999), http.StatusNotFound},
		{"non-integer id", "/posts/abc", http.StatusBadRequest},
	}
	for _, tt := range tests {
		var e api.Error
		if res := deletePost(t, ts, tt.path, testOrigin, m.adminSession, &e); res.StatusCode != tt.want || e.Message == "" {
			t.Errorf("DeletePost(%s) status = %d, want %d with Error", tt.name, res.StatusCode, tt.want)
		}
	}
}

func TestDeletePost_Unauthenticated(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	live1, _, _ := threeComments(t, pool, m.aPost, m.aID)

	tests := []struct {
		name              string
		origin, sessionID string
		want              int
	}{
		{"no cookie", testOrigin, "", http.StatusUnauthorized},
		{"expired session", testOrigin, m.expiredSession, http.StatusUnauthorized},
		{"no Origin", "", m.aSession, http.StatusForbidden},
	}
	for _, tt := range tests {
		var e api.Error
		if res := deletePost(t, ts, postPath(m.aPost), tt.origin, tt.sessionID, &e); res.StatusCode != tt.want || e.Message == "" {
			t.Errorf("DeletePost(%s) status = %d, want %d with Error", tt.name, res.StatusCode, tt.want)
		}
		if testdb.ReadPost(t, pool, m.aPost).DeletedAt != nil || testdb.CommentDeletedAt(t, pool, live1) != nil {
			t.Errorf("DeletePost(%s) changed post or comment, want unchanged", tt.name)
		}
	}
}
