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
	"community-board/backend/internal/db"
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
		{"NUL", api.CreateCommentRequest{Body: "댓\x00글"}},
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

// waitForLock은 done이 닫히거나, 다른 연결이 잠금을 기다리기 시작할 때까지 기다린다.
func waitForLock(t *testing.T, pool *pgxpool.Pool, done <-chan struct{}) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		select {
		case <-done:
			return
		case <-time.After(10 * time.Millisecond):
		}
		var waiting bool
		err := pool.QueryRow(t.Context(),
			"SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock')").Scan(&waiting)
		if err != nil {
			t.Fatalf("read pg_stat_activity: %v", err)
		}
		if waiting {
			return
		}
	}
	t.Fatal("request neither finished nor waited for a lock in 5s")
}

// 게시글 삭제가 끝나기 전에 온 등록은 삭제를 기다렸다가 404다(plan.md 3절 "검사 순서와 응답").
func TestCreateComment_WhilePostDeleting(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID, _, ids := seedPosts(t, pool, 1)
	_, sessionID := loggedIn(t, pool, "푸른고래")
	tx, err := pool.Begin(t.Context())
	if err != nil {
		t.Fatalf("begin: %v", err)
	}
	defer func() { _ = tx.Rollback(t.Context()) }()
	if _, err := db.New(tx).DeletePost(t.Context(), db.DeletePostParams{PostID: ids[0], AdminID: authorID}); err != nil {
		t.Fatalf("delete post: %v", err)
	}

	done := make(chan struct{})
	var status int
	go func() {
		defer close(done)
		status = send(t, ts, http.MethodPost, commentsPath(ids[0]), api.CreateCommentRequest{Body: "댓글"}, testOrigin, sessionID, nil).StatusCode
	}()
	waitForLock(t, pool, done)
	if err := tx.Commit(t.Context()); err != nil {
		t.Fatalf("commit: %v", err)
	}
	<-done
	if status != http.StatusNotFound {
		t.Errorf("CreateComment(post being deleted) status = %d, want %d", status, http.StatusNotFound)
	}
	if n := liveComments(t, pool, ids[0]); n != 0 {
		t.Errorf("live comments on deleted post = %d, want 0", n)
	}
}

// 등록이 끝나기 전에 온 게시글 삭제는 등록을 기다렸다가 그 댓글도 함께 지운다(CB-FR-022).
func TestDeletePost_WhileCommentCreating(t *testing.T) {
	ts, pool := newTestServer(t)
	m := seedManagedPosts(t, pool)
	tx, err := pool.Begin(t.Context())
	if err != nil {
		t.Fatalf("begin: %v", err)
	}
	defer func() { _ = tx.Rollback(t.Context()) }()
	if _, err := db.New(tx).CreateComment(t.Context(), db.CreateCommentParams{PostID: m.aPost, AuthorID: m.aID, Body: "댓글"}); err != nil {
		t.Fatalf("create comment: %v", err)
	}

	done := make(chan struct{})
	var status int
	go func() {
		defer close(done)
		status = deletePost(t, ts, postPath(m.aPost), testOrigin, m.aSession, nil).StatusCode
	}()
	waitForLock(t, pool, done)
	if err := tx.Commit(t.Context()); err != nil {
		t.Fatalf("commit: %v", err)
	}
	<-done
	if status != http.StatusNoContent {
		t.Errorf("DeletePost(while comment creating) status = %d, want %d", status, http.StatusNoContent)
	}
	if n := liveComments(t, pool, m.aPost); n != 0 {
		t.Errorf("live comments on deleted post = %d, want 0", n)
	}
}

// liveComments는 게시글의 삭제되지 않은 댓글 수다.
func liveComments(t *testing.T, pool *pgxpool.Pool, postID int64) (n int) {
	t.Helper()
	if err := pool.QueryRow(t.Context(), "SELECT count(*) FROM comments WHERE post_id = $1 AND deleted_at IS NULL", postID).Scan(&n); err != nil {
		t.Fatalf("count live comments: %v", err)
	}
	return n
}

// deleteComment는 sessionID와 origin으로 댓글을 지우고 응답과 본문(성공이면 CommentList, 아니면 Error)을 out에 읽는다.
func deleteComment(t *testing.T, ts *httptest.Server, commentID int64, origin, sessionID string, out any) *http.Response {
	t.Helper()
	return send(t, ts, http.MethodDelete, fmt.Sprintf("/comments/%d", commentID), nil, origin, sessionID, out)
}

// commentIDs는 목록의 댓글 ID들이다.
func commentIDs(list api.CommentList) []int64 {
	ids := []int64{}
	for _, c := range list.Items {
		ids = append(ids, c.Id)
	}
	return ids
}

// twoComments는 게시글 하나와 회원 A, B를 넣고, A와 B의 댓글을 하나씩 단다.
func twoComments(t *testing.T, pool *pgxpool.Pool) (postID int64, aSession string, aComment, bComment int64) {
	t.Helper()
	_, _, ids := seedPosts(t, pool, 1)
	postID = ids[0]
	aID, aSession := loggedIn(t, pool, "회원A")
	bID, _ := loggedIn(t, pool, "회원B")
	aComment = testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: aID, Body: "A의 댓글", CreatedAt: baseTime})
	bComment = testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: bID, Body: "B의 댓글", CreatedAt: baseTime.Add(time.Minute)})
	return postID, aSession, aComment, bComment
}

func TestDeleteComment_Author(t *testing.T) {
	ts, pool := newTestServer(t)
	postID, aSession, aComment, bComment := twoComments(t, pool)

	var got api.CommentList
	res := deleteComment(t, ts, aComment, testOrigin, aSession, &got)
	if res.StatusCode != http.StatusOK {
		t.Fatalf("DeleteComment(own) status = %d, want %d", res.StatusCode, http.StatusOK)
	}
	if ids := commentIDs(got); fmt.Sprint(ids) != fmt.Sprint([]int64{bComment}) {
		t.Errorf("DeleteComment(own) items = %v, want [%d]", ids, bComment)
	}
	if got.Items[0].CanDelete {
		t.Errorf("DeleteComment(own).items[0].canDelete = true, want false (other author)")
	}
	if !testdb.CommentDeleted(t, pool, aComment) {
		t.Errorf("comment %d deleted_at is null after DeleteComment, want set (row kept)", aComment)
	}
	if logs := testdb.AdminLogs(t, pool); len(logs) != 0 {
		t.Errorf("admin_logs after author DeleteComment = %+v, want none", logs)
	}
	if n := commentCountInList(t, ts, postID); n != 1 {
		t.Errorf("ListPosts() commentCount after DeleteComment = %d, want 1", n)
	}

	var e api.Error
	if res := deleteComment(t, ts, aComment, testOrigin, aSession, &e); res.StatusCode != http.StatusNotFound || e.Message == "" {
		t.Errorf("DeleteComment(again) status = %d, want %d with Error", res.StatusCode, http.StatusNotFound)
	}
}

func TestDeleteComment_Forbidden(t *testing.T) {
	ts, pool := newTestServer(t)
	postID, aSession, _, bComment := twoComments(t, pool)

	var e api.Error
	if res := deleteComment(t, ts, bComment, testOrigin, aSession, &e); res.StatusCode != http.StatusForbidden || e.Message == "" {
		t.Errorf("DeleteComment(other's) status = %d, want %d with Error", res.StatusCode, http.StatusForbidden)
	}
	if testdb.CommentDeleted(t, pool, bComment) {
		t.Errorf("comment %d deleted after forbidden DeleteComment, want kept", bComment)
	}
	if n := commentCountInList(t, ts, postID); n != 2 {
		t.Errorf("ListPosts() commentCount after forbidden DeleteComment = %d, want 2", n)
	}
}

func TestDeleteComment_Admin(t *testing.T) {
	ts, pool := newTestServer(t)
	postID, _, aComment, bComment := twoComments(t, pool)
	adminID, adminSession := loggedInAdmin(t, pool, "관리자")
	adminComment := testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: postID, AuthorID: adminID, Body: "관리자 댓글", CreatedAt: baseTime.Add(2 * time.Minute)})

	var got api.CommentList
	res := deleteComment(t, ts, aComment, testOrigin, adminSession, &got)
	if res.StatusCode != http.StatusOK {
		t.Fatalf("DeleteComment(admin, other's) status = %d, want %d", res.StatusCode, http.StatusOK)
	}
	if ids := commentIDs(got); fmt.Sprint(ids) != fmt.Sprint([]int64{bComment, adminComment}) {
		t.Errorf("DeleteComment(admin) items = %v, want [%d %d]", ids, bComment, adminComment)
	}
	for _, c := range got.Items {
		if !c.CanDelete {
			t.Errorf("DeleteComment(admin) item %d canDelete = false, want true", c.Id)
		}
	}
	if !testdb.CommentDeleted(t, pool, aComment) {
		t.Errorf("comment %d not deleted by admin", aComment)
	}
	want := []testdb.AdminLog{{AdminID: adminID, Action: "delete_comment", CommentID: aComment}}
	if logs := testdb.AdminLogs(t, pool); fmt.Sprint(logs) != fmt.Sprint(want) {
		t.Errorf("admin_logs = %+v, want %+v", logs, want)
	}

	// 관리자가 자기 댓글을 지우면 로그를 남기지 않는다(CB-D-024).
	if res := deleteComment(t, ts, adminComment, testOrigin, adminSession, &got); res.StatusCode != http.StatusOK {
		t.Fatalf("DeleteComment(admin, own) status = %d, want %d", res.StatusCode, http.StatusOK)
	}
	if !testdb.CommentDeleted(t, pool, adminComment) {
		t.Errorf("comment %d not deleted by its admin author", adminComment)
	}
	if logs := testdb.AdminLogs(t, pool); fmt.Sprint(logs) != fmt.Sprint(want) {
		t.Errorf("admin_logs after admin deletes own = %+v, want %+v", logs, want)
	}
	// 이미 지운 댓글은 관리자에게도 404이고 로그가 늘지 않는다.
	var e api.Error
	if res := deleteComment(t, ts, aComment, testOrigin, adminSession, &e); res.StatusCode != http.StatusNotFound {
		t.Errorf("DeleteComment(admin, deleted) status = %d, want %d", res.StatusCode, http.StatusNotFound)
	}
	if logs := testdb.AdminLogs(t, pool); fmt.Sprint(logs) != fmt.Sprint(want) {
		t.Errorf("admin_logs after deleting again = %+v, want %+v", logs, want)
	}
}

func TestDeleteComment_NotFound(t *testing.T) {
	ts, pool := newTestServer(t)
	authorID := testdb.InsertMember(t, pool, "작성자")
	deletedPostID := testdb.InsertPost(t, pool, testdb.Post{AuthorID: authorID, Title: "삭제된 글", Body: "본문", DeletedAt: &baseTime})
	_, adminSession := loggedInAdmin(t, pool, "관리자")
	onDeletedPost := testdb.InsertCommentAt(t, pool, testdb.Comment{PostID: deletedPostID, AuthorID: authorID, Body: "댓글", CreatedAt: baseTime})

	for _, id := range []int64{9999, onDeletedPost} {
		var e api.Error
		if res := deleteComment(t, ts, id, testOrigin, adminSession, &e); res.StatusCode != http.StatusNotFound || e.Message == "" {
			t.Errorf("DeleteComment(%d) status = %d, want %d with Error", id, res.StatusCode, http.StatusNotFound)
		}
	}
	if testdb.CommentDeleted(t, pool, onDeletedPost) {
		t.Errorf("comment %d on deleted post was deleted, want kept", onDeletedPost)
	}
	if logs := testdb.AdminLogs(t, pool); len(logs) != 0 {
		t.Errorf("admin_logs after not found = %+v, want none", logs)
	}
}

func TestDeleteComment_Unauthenticated(t *testing.T) {
	ts, pool := newTestServer(t)
	_, aSession, aComment, _ := twoComments(t, pool)
	var aID int64
	if err := pool.QueryRow(t.Context(), "SELECT author_id FROM comments WHERE id = $1", aComment).Scan(&aID); err != nil {
		t.Fatalf("read comment author: %v", err)
	}
	expired := testdb.InsertSession(t, pool, aID, time.Now().Add(-time.Second))

	tests := []struct {
		name      string
		origin    string
		sessionID string
		want      int
	}{
		{"no cookie", testOrigin, "", http.StatusUnauthorized},
		{"unknown session", testOrigin, "unknown-session-id", http.StatusUnauthorized},
		{"expired session", testOrigin, expired, http.StatusUnauthorized},
		{"no Origin", "", aSession, http.StatusForbidden},
	}
	for _, tt := range tests {
		var e api.Error
		res := deleteComment(t, ts, aComment, tt.origin, tt.sessionID, &e)
		if res.StatusCode != tt.want || e.Message == "" {
			t.Errorf("DeleteComment(%s) status = %d, want %d with Error", tt.name, res.StatusCode, tt.want)
		}
		if testdb.CommentDeleted(t, pool, aComment) {
			t.Fatalf("DeleteComment(%s) deleted the comment, want kept", tt.name)
		}
	}
	// 로그인 확인이 댓글 확인보다 먼저다.
	var e api.Error
	if res := deleteComment(t, ts, 9999, testOrigin, "", &e); res.StatusCode != http.StatusUnauthorized {
		t.Errorf("DeleteComment(no cookie, missing) status = %d, want %d", res.StatusCode, http.StatusUnauthorized)
	}
}
