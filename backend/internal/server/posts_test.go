package server_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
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
