package server_test

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"community-board/backend/internal/api"
	"community-board/backend/internal/testdb"
)

// commentsPath는 게시글의 댓글 목록과 작성 경로다.
func commentsPath(postID int64) string {
	return fmt.Sprintf("/posts/%d/comments", postID)
}

// listComments는 sessionID(비어 있으면 쿠키 없음)로 댓글 목록을 읽고 상태 코드와 목록을 돌려준다.
func listComments(t *testing.T, ts *httptest.Server, postID int64, sessionID string) (int, api.CommentList) {
	t.Helper()
	var got api.CommentList
	res := send(t, ts, http.MethodGet, commentsPath(postID), nil, "", sessionID, &got)
	return res.StatusCode, got
}

// commentCountInList는 게시글 목록 첫 페이지에서 postID의 commentCount를 읽는다.
func commentCountInList(t *testing.T, ts *httptest.Server, postID int64) int {
	t.Helper()
	var page api.PostPage
	if code := get(t, ts, "/posts", &page); code != http.StatusOK {
		t.Fatalf("ListPosts() status = %d, want %d", code, http.StatusOK)
	}
	for _, p := range page.Items {
		if p.Id == postID {
			return p.CommentCount
		}
	}
	t.Fatalf("ListPosts() has no post %d", postID)
	return 0
}

// loggedInAdmin은 관리자 한 명과 그 관리자의 유효한 세션을 넣는다.
func loggedInAdmin(t *testing.T, pool *pgxpool.Pool, nickname string) (adminID int64, sessionID string) {
	t.Helper()
	adminID = testdb.InsertAdmin(t, pool, nickname)
	return adminID, testdb.InsertSession(t, pool, adminID, time.Now().Add(time.Hour))
}

func TestListComments_Order(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID, _, ids := seedPosts(t, pool, 2)
	postID, otherPostID := ids[0], ids[1]

	// 넣는 순서와 작성 시각 순서를 섞는다. i번째 댓글의 시각은 (i*7 mod 30)분, 0번과 1번은 같은 시각이다.
	minutes := make([]int, 30)
	for i := range minutes {
		minutes[i] = i * 7 % 30
	}
	minutes[1] = minutes[0]
	type inserted struct {
		id      int64
		minute  int
		body    string
		created time.Time
	}
	var all []inserted
	for i, m := range minutes {
		created := baseTime.Add(time.Duration(m) * time.Minute)
		body := fmt.Sprintf("댓글 %d", i)
		id := testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: authorID, Body: body, CreatedAt: created})
		all = append(all, inserted{id, m, body, created})
	}
	testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: authorID, Body: "삭제됨", CreatedAt: baseTime, Deleted: true})
	testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: otherPostID, AuthorID: authorID, Body: "다른 글", CreatedAt: baseTime})
	viewsBefore := testdb.ViewCount(t, pool, postID)

	code, got := listComments(t, ts, postID, "")
	if code != http.StatusOK {
		t.Fatalf("ListComments() status = %d, want %d", code, http.StatusOK)
	}
	if len(got.Items) != 30 {
		t.Fatalf("ListComments() items = %d, want 30", len(got.Items))
	}
	// 기대 순서: 시각 오름차순, 같으면 ID 오름차순.
	want := make([]inserted, 0, 30)
	for m := range 30 {
		for _, c := range all {
			if c.minute == m {
				want = append(want, c)
			}
		}
	}
	for i, c := range got.Items {
		w := want[i]
		if c.Id != w.id || c.Body != w.body || c.AuthorNickname != "작성자1" || !c.CreatedAt.Equal(w.created) {
			t.Errorf("ListComments().items[%d] = %+v, want id %d body %q author 작성자1 createdAt %v", i, c, w.id, w.body, w.created)
		}
		if c.CanDelete {
			t.Errorf("ListComments(no cookie).items[%d].canDelete = true, want false", i)
		}
	}
	if v := testdb.ViewCount(t, pool, postID); v != viewsBefore {
		t.Errorf("view_count after ListComments() = %d, want %d", v, viewsBefore)
	}

	deletedPostID := testdb.InsertPost(t, pool, testdb.Post{AuthorID: authorID, Title: "삭제된 글", Body: "본문", DeletedAt: &baseTime})
	for _, id := range []int64{9999, deletedPostID} {
		var e api.Error
		res := send(t, ts, http.MethodGet, commentsPath(id), nil, "", "", &e)
		if res.StatusCode != http.StatusNotFound || e.Message == "" {
			t.Errorf("ListComments(post %d) status = %d, want %d with Error", id, res.StatusCode, http.StatusNotFound)
		}
	}
	var e api.Error
	if res := send(t, ts, http.MethodGet, "/posts/abc/comments", nil, "", "", &e); res.StatusCode != http.StatusBadRequest || e.Message == "" {
		t.Errorf("ListComments(postId=abc) status = %d, want %d with Error", res.StatusCode, http.StatusBadRequest)
	}
}

func TestListComments_CanDelete(t *testing.T) {
	ts, pool := newTestServer(t)
	_, _, ids := seedPosts(t, pool, 1)
	postID := ids[0]
	aID, aSession := loggedIn(t, pool, "회원A")
	bID, _ := loggedIn(t, pool, "회원B")
	adminID, adminSession := loggedInAdmin(t, pool, "관리자")
	expired := testdb.InsertSession(t, pool, aID, time.Now().Add(-time.Second))
	for i, author := range []int64{aID, bID, adminID} {
		testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: author, Body: "댓글",
			CreatedAt: baseTime.Add(time.Duration(i) * time.Minute)})
	}

	tests := []struct {
		name      string
		sessionID string
		want      []bool
	}{
		{"author A", aSession, []bool{true, false, false}},
		{"admin", adminSession, []bool{true, true, true}},
		{"expired session", expired, []bool{false, false, false}},
		{"unknown session", "unknown-session-id", []bool{false, false, false}},
	}
	for _, tt := range tests {
		code, got := listComments(t, ts, postID, tt.sessionID)
		if code != http.StatusOK {
			t.Errorf("ListComments(%s) status = %d, want %d", tt.name, code, http.StatusOK)
			continue
		}
		var gotCan []bool
		for _, c := range got.Items {
			gotCan = append(gotCan, c.CanDelete)
		}
		if fmt.Sprint(gotCan) != fmt.Sprint(tt.want) {
			t.Errorf("ListComments(%s) canDelete = %v, want %v", tt.name, gotCan, tt.want)
		}
	}
}

func TestCreateComment_Success(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID, _, ids := seedPosts(t, pool, 1)
	postID := ids[0]
	oldID := testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: authorID, Body: "기존 댓글", CreatedAt: baseTime})
	memberID, sessionID := loggedIn(t, pool, "푸른고래")

	body := "\n 첫 줄\n둘째 줄 "
	var got api.CommentList
	res := send(t, ts, http.MethodPost, commentsPath(postID), api.CreateCommentRequest{Body: body}, testOrigin, sessionID, &got)
	if res.StatusCode != http.StatusCreated {
		t.Fatalf("CreateComment() status = %d, want %d", res.StatusCode, http.StatusCreated)
	}
	if len(got.Items) != 2 || got.Items[0].Id != oldID {
		t.Fatalf("CreateComment() items = %+v, want old comment %d then new", got.Items, oldID)
	}
	if got.Items[0].CanDelete {
		t.Errorf("CreateComment().items[0].canDelete = true, want false (other author)")
	}
	created := got.Items[1]
	if created.Body != body || created.AuthorNickname != "푸른고래" || !created.CanDelete {
		t.Errorf("CreateComment() new item = %+v, want body %q author 푸른고래 canDelete true", created, body)
	}
	var storedAuthor int64
	var storedBody string
	var deleted bool
	if err := pool.QueryRow(t.Context(), "SELECT author_id, body, deleted_at IS NOT NULL FROM comments WHERE id = $1", created.Id).
		Scan(&storedAuthor, &storedBody, &deleted); err != nil {
		t.Fatalf("read comment %d: %v", created.Id, err)
	}
	if storedAuthor != memberID || storedBody != body || deleted {
		t.Errorf("CreateComment() stored author %d body %q deleted %v, want %d %q false", storedAuthor, storedBody, deleted, memberID, body)
	}
	if n := commentCountInList(t, ts, postID); n != 2 {
		t.Errorf("ListPosts() commentCount after CreateComment() = %d, want 2", n)
	}

	// 관리자도 쓸 수 있고(CB-D-004), 최대 길이는 받는다.
	_, adminSession := loggedInAdmin(t, pool, "관리자")
	tests := []struct {
		name      string
		sessionID string
		body      string
	}{
		{"admin", adminSession, "관리자 댓글"},
		{"500 chars", sessionID, strings.Repeat("가", 500)},
		// 코드 포인트 500, UTF-16 길이 500 초과.
		{"emoji 500 code points", sessionID, strings.Repeat("가", 250) + strings.Repeat("🏔", 250)},
	}
	for _, tt := range tests {
		var got api.CommentList
		res := send(t, ts, http.MethodPost, commentsPath(postID), api.CreateCommentRequest{Body: tt.body}, testOrigin, tt.sessionID, &got)
		if res.StatusCode != http.StatusCreated {
			t.Errorf("CreateComment(%s) status = %d, want %d", tt.name, res.StatusCode, http.StatusCreated)
			continue
		}
		if last := got.Items[len(got.Items)-1]; last.Body != tt.body {
			t.Errorf("CreateComment(%s) last body len %d, want as sent (len %d)", tt.name, len(last.Body), len(tt.body))
		}
	}
}

func TestCreateComment_InvalidInput(t *testing.T) {
	ts, pool := newTestServer(t)
	_, _, ids := seedPosts(t, pool, 1)
	postID := ids[0]
	_, sessionID := loggedIn(t, pool, "푸른고래")

	tests := []struct {
		name string
		body any
	}{
		{"empty", api.CreateCommentRequest{Body: ""}},
		{"spaces", api.CreateCommentRequest{Body: "  "}},
		{"tab newline", api.CreateCommentRequest{Body: "\t\n"}},
		{"ideographic space", api.CreateCommentRequest{Body: "　"}},
		{"501 chars", api.CreateCommentRequest{Body: strings.Repeat("가", 501)}},
		{"missing body", map[string]string{}},
	}
	for _, tt := range tests {
		var e api.Error
		res := send(t, ts, http.MethodPost, commentsPath(postID), tt.body, testOrigin, sessionID, &e)
		if res.StatusCode != http.StatusBadRequest {
			t.Errorf("CreateComment(%s) status = %d, want %d", tt.name, res.StatusCode, http.StatusBadRequest)
			continue
		}
		fields := fieldsOf(e)
		if len(fields) != 1 || fields[0].Field != api.Body || fields[0].Reason != api.Invalid {
			t.Errorf("CreateComment(%s) fields = %+v, want [body invalid]", tt.name, fields)
		}
	}
	if n := commentCountInList(t, ts, postID); n != 0 {
		t.Errorf("ListPosts() commentCount after invalid CreateComment = %d, want 0", n)
	}
}

func TestCreateComment_Unauthenticated(t *testing.T) {
	ts, pool := newTestServer(t)
	_, _, ids := seedPosts(t, pool, 1)
	postID := ids[0]
	memberID, sessionID := loggedIn(t, pool, "푸른고래")
	expired := testdb.InsertSession(t, pool, memberID, time.Now().Add(-time.Second))
	valid := api.CreateCommentRequest{Body: "댓글"}

	tests := []struct {
		name      string
		sessionID string
		body      any
	}{
		{"no cookie", "", valid},
		{"unknown session", "unknown-session-id", valid},
		{"expired session", expired, valid},
		// 로그인 확인이 입력값 검사보다 먼저다(plan.md 3절 "검사 순서와 응답").
		{"no cookie, invalid input", "", api.CreateCommentRequest{Body: ""}},
		{"no cookie, missing body", "", map[string]string{}},
	}
	for _, tt := range tests {
		var e api.Error
		res := send(t, ts, http.MethodPost, commentsPath(postID), tt.body, testOrigin, tt.sessionID, &e)
		if res.StatusCode != http.StatusUnauthorized || e.Message == "" {
			t.Errorf("CreateComment(%s) status = %d, want %d with Error", tt.name, res.StatusCode, http.StatusUnauthorized)
		}
	}

	var e api.Error
	if res := send(t, ts, http.MethodPost, commentsPath(postID), valid, "", sessionID, &e); res.StatusCode != http.StatusForbidden || e.Message == "" {
		t.Errorf("CreateComment(no Origin) status = %d, want %d with Error", res.StatusCode, http.StatusForbidden)
	}
	if n := commentCountInList(t, ts, postID); n != 0 {
		t.Errorf("ListPosts() commentCount after rejected CreateComment = %d, want 0", n)
	}
}

func TestCreateComment_PostNotFound(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID, _, _ := seedPosts(t, pool, 1)
	deletedPostID := testdb.InsertPost(t, pool, testdb.Post{AuthorID: authorID, Title: "삭제된 글", Body: "본문", DeletedAt: &baseTime})
	_, sessionID := loggedIn(t, pool, "푸른고래")

	for _, id := range []int64{9999, deletedPostID} {
		var e api.Error
		res := send(t, ts, http.MethodPost, commentsPath(id), api.CreateCommentRequest{Body: "댓글"}, testOrigin, sessionID, &e)
		if res.StatusCode != http.StatusNotFound || e.Message == "" {
			t.Errorf("CreateComment(post %d) status = %d, want %d with Error", id, res.StatusCode, http.StatusNotFound)
		}
		// 입력값 검사가 게시글 확인보다 먼저다.
		res = send(t, ts, http.MethodPost, commentsPath(id), api.CreateCommentRequest{Body: ""}, testOrigin, sessionID, &e)
		if res.StatusCode != http.StatusBadRequest {
			t.Errorf("CreateComment(post %d, empty) status = %d, want %d", id, res.StatusCode, http.StatusBadRequest)
		}
	}
	var n int
	if err := pool.QueryRow(t.Context(), "SELECT count(*) FROM comments").Scan(&n); err != nil {
		t.Fatalf("count comments: %v", err)
	}
	if n != 0 {
		t.Errorf("comments count after CreateComment to missing post = %d, want 0", n)
	}
}
