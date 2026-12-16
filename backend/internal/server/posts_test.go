package server_test

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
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
