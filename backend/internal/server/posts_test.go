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
