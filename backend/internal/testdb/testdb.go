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
	exec(t, pool, "TRUNCATE sessions, login_attempts, comments, posts, members RESTART IDENTITY CASCADE")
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

// ViewCount는 DB에 저장된 게시글의 조회수를 읽는다.
func ViewCount(t *testing.T, pool *pgxpool.Pool, postID int64) int {
	t.Helper()
	var n int
	if err := pool.QueryRow(context.Background(), "SELECT view_count FROM posts WHERE id = $1", postID).Scan(&n); err != nil {
		t.Fatalf("read view_count of post %d: %v", postID, err)
	}
	return n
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
