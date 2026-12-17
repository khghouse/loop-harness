// Package testdb는 테스트에서만 쓰는 DB 도우미다(docs ADR-0007).
// DATABASE_URL의 테스트 DB에 연결하고, 테이블을 비우고, 데이터를 SQL로 넣는다.
package testdb

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"community-board/backend/internal/auth"
)

// Open은 DATABASE_URL로 연결하고 모든 테이블을 비운 풀을 돌려준다. 풀은 테스트가 끝나면 닫힌다.
func Open(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		t.Fatal("DATABASE_URL is not set")
	}
	pool, err := pgxpool.New(context.Background(), url)
	if err != nil {
		t.Fatalf("pgxpool.New: %v", err)
	}
	t.Cleanup(pool.Close)
	Reset(t, pool)
	return pool
}

// Reset은 모든 테이블을 비우고 ID를 처음부터 다시 매긴다.
func Reset(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	exec(t, pool, "TRUNCATE admin_logs, sessions, login_attempts, comments, posts, members RESTART IDENTITY CASCADE")
}

// InsertMember는 회원을 넣고 ID를 돌려준다.
func InsertMember(t *testing.T, pool *pgxpool.Pool, nickname string) int64 {
	t.Helper()
	return insert(t, pool,
		"INSERT INTO members (email, nickname, password_hash) VALUES ($1, $2, 'x') RETURNING id",
		nickname+"@example.com", nickname)
}

// InsertMemberWithPassword는 password로 로그인할 수 있는 회원을 넣고 ID를 돌려준다.
// email과 nickname은 정규화된 값으로 넘긴다.
func InsertMemberWithPassword(t *testing.T, pool *pgxpool.Pool, email, nickname, password string) int64 {
	t.Helper()
	hash, err := auth.HashPassword(password)
	if err != nil {
		t.Fatalf("auth.HashPassword: %v", err)
	}
	return insert(t, pool,
		"INSERT INTO members (email, nickname, password_hash) VALUES ($1, $2, $3) RETURNING id",
		email, nickname, hash)
}

// InsertSession은 회원의 세션을 expiresAt에 끝나게 넣고, 쿠키에 실을 세션 ID를 돌려준다.
func InsertSession(t *testing.T, pool *pgxpool.Pool, memberID int64, expiresAt time.Time) string {
	t.Helper()
	id, err := auth.NewSessionID()
	if err != nil {
		t.Fatalf("auth.NewSessionID: %v", err)
	}
	exec(t, pool,
		"INSERT INTO sessions (token_hash, member_id, expires_at) VALUES ($1, $2, $3)",
		auth.HashSessionID(id), memberID, expiresAt)
	return id
}

// Post는 InsertPost로 넣을 게시글이다. 비어 있는 시각은 NULL(CreatedAt은 기본값)로 넣는다.
type Post struct {
	AuthorID  int64
	Title     string
	Body      string
	ViewCount int
	CreatedAt time.Time
	UpdatedAt *time.Time
	DeletedAt *time.Time
}

// InsertPost는 게시글을 넣고 ID를 돌려준다.
func InsertPost(t *testing.T, pool *pgxpool.Pool, p Post) int64 {
	t.Helper()
	var createdAt *time.Time
	if !p.CreatedAt.IsZero() {
		createdAt = &p.CreatedAt
	}
	return insert(t, pool,
		`INSERT INTO posts (author_id, title, body, view_count, created_at, updated_at, deleted_at)
		 VALUES ($1, $2, $3, $4, COALESCE($5, now()), $6, $7) RETURNING id`,
		p.AuthorID, p.Title, p.Body, p.ViewCount, createdAt, p.UpdatedAt, p.DeletedAt)
}

// InsertComment는 댓글을 넣고 ID를 돌려준다. deleted면 삭제된 댓글로 넣는다.
func InsertComment(t *testing.T, pool *pgxpool.Pool, postID, authorID int64, deleted bool) int64 {
	t.Helper()
	return insert(t, pool,
		`INSERT INTO comments (post_id, author_id, body, deleted_at)
		 VALUES ($1, $2, '댓글', CASE WHEN $3::boolean THEN now() END) RETURNING id`,
		postID, authorID, deleted)
}

// InsertAdmin은 관리자 회원(role admin)을 넣고 ID를 돌려준다.
func InsertAdmin(t *testing.T, pool *pgxpool.Pool, nickname string) int64 {
	t.Helper()
	return insert(t, pool,
		"INSERT INTO members (email, nickname, password_hash, role) VALUES ($1, $2, 'x', 'admin') RETURNING id",
		nickname+"@example.com", nickname)
}

// Comment는 InsertCommentAt으로 넣을 댓글이다. CreatedAt이 비어 있으면 기본값(현재 시각)으로 넣는다.
type Comment struct {
	PostID    int64
	AuthorID  int64
	Body      string
	CreatedAt time.Time
	Deleted   bool
}

// InsertCommentAt은 작성자, 본문, 작성 시각을 정해 댓글을 넣고 ID를 돌려준다.
func InsertCommentAt(t *testing.T, pool *pgxpool.Pool, c Comment) int64 {
	t.Helper()
	var createdAt *time.Time
	if !c.CreatedAt.IsZero() {
		createdAt = &c.CreatedAt
	}
	return insert(t, pool,
		`INSERT INTO comments (post_id, author_id, body, created_at, deleted_at)
		 VALUES ($1, $2, $3, COALESCE($4, now()), CASE WHEN $5::boolean THEN now() END) RETURNING id`,
		c.PostID, c.AuthorID, c.Body, createdAt, c.Deleted)
}

// CommentDeleted는 댓글 행의 deleted_at이 있는지 읽는다.
func CommentDeleted(t *testing.T, pool *pgxpool.Pool, commentID int64) bool {
	t.Helper()
	var deleted bool
	if err := pool.QueryRow(context.Background(),
		"SELECT deleted_at IS NOT NULL FROM comments WHERE id = $1", commentID).Scan(&deleted); err != nil {
		t.Fatalf("read deleted_at of comment %d: %v", commentID, err)
	}
	return deleted
}

// AdminLog는 admin_logs의 한 행이다. 비어 있는 CommentID, PostID는 0이다.
type AdminLog struct {
	AdminID   int64
	Action    string
	CommentID int64
	PostID    int64
}

// AdminLogs는 admin_logs의 행을 ID 순으로 모두 읽는다.
func AdminLogs(t *testing.T, pool *pgxpool.Pool) []AdminLog {
	t.Helper()
	rows, err := pool.Query(context.Background(), "SELECT admin_id, action, COALESCE(comment_id, 0), COALESCE(post_id, 0) FROM admin_logs ORDER BY id")
	if err != nil {
		t.Fatalf("read admin_logs: %v", err)
	}
	defer rows.Close()
	var logs []AdminLog
	for rows.Next() {
		var l AdminLog
		if err := rows.Scan(&l.AdminID, &l.Action, &l.CommentID, &l.PostID); err != nil {
			t.Fatalf("scan admin_logs: %v", err)
		}
		logs = append(logs, l)
	}
	if err := rows.Err(); err != nil {
		t.Fatalf("read admin_logs: %v", err)
	}
	return logs
}

// ViewCount는 DB에 저장된 게시글의 조회수를 읽는다.
func ViewCount(t *testing.T, pool *pgxpool.Pool, postID int64) int {
	t.Helper()
	var n int
	if err := pool.QueryRow(context.Background(), "SELECT view_count FROM posts WHERE id = $1", postID).Scan(&n); err != nil {
		t.Fatalf("read view_count of post %d: %v", postID, err)
	}
	return n
}

// PostRow는 DB에 저장된 게시글 한 행의 값이다. 비어 있는 시각은 nil이다.
type PostRow struct {
	AuthorID  int64
	Title     string
	Body      string
	ViewCount int
	CreatedAt time.Time
	UpdatedAt *time.Time
	DeletedAt *time.Time
}

// ReadPost는 DB에 저장된 게시글 한 행을 읽는다. 삭제 여부는 DeletedAt으로 본다.
func ReadPost(t *testing.T, pool *pgxpool.Pool, postID int64) PostRow {
	t.Helper()
	var p PostRow
	if err := pool.QueryRow(context.Background(),
		"SELECT author_id, title, body, view_count, created_at, updated_at, deleted_at FROM posts WHERE id = $1", postID).
		Scan(&p.AuthorID, &p.Title, &p.Body, &p.ViewCount, &p.CreatedAt, &p.UpdatedAt, &p.DeletedAt); err != nil {
		t.Fatalf("read post %d: %v", postID, err)
	}
	return p
}

// CommentDeletedAt은 댓글 행의 deleted_at을 읽는다. 없으면 nil이다.
func CommentDeletedAt(t *testing.T, pool *pgxpool.Pool, commentID int64) *time.Time {
	t.Helper()
	var at *time.Time
	if err := pool.QueryRow(context.Background(),
		"SELECT deleted_at FROM comments WHERE id = $1", commentID).Scan(&at); err != nil {
		t.Fatalf("read deleted_at of comment %d: %v", commentID, err)
	}
	return at
}

func exec(t *testing.T, pool *pgxpool.Pool, sql string, args ...any) {
	t.Helper()
	if _, err := pool.Exec(context.Background(), sql, args...); err != nil {
		t.Fatalf("exec %q: %v", sql, err)
	}
}

func insert(t *testing.T, pool *pgxpool.Pool, sql string, args ...any) int64 {
	t.Helper()
	var id int64
	if err := pool.QueryRow(context.Background(), sql, args...).Scan(&id); err != nil {
		t.Fatalf("insert %q: %v", sql, err)
	}
	return id
}
