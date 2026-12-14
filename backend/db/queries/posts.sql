-- name: ListPosts :many
-- 삭제되지 않은 게시글을 최신순으로 한 페이지 읽는다. 댓글 수는 삭제되지 않은 댓글만 센다.
SELECT
    p.id,
    p.title,
    m.nickname AS author_nickname,
    p.created_at,
    p.view_count,
    (SELECT count(*) FROM comments c WHERE c.post_id = p.id AND c.deleted_at IS NULL)::integer AS comment_count
FROM posts p
JOIN members m ON m.id = p.author_id
WHERE p.deleted_at IS NULL
ORDER BY p.created_at DESC, p.id DESC
LIMIT sqlc.arg('limit')::integer OFFSET sqlc.arg('offset')::integer;

-- name: CountPosts :one
-- 삭제되지 않은 게시글 수.
SELECT count(*)::integer FROM posts WHERE deleted_at IS NULL;

-- name: ViewPost :one
-- 삭제되지 않은 게시글의 조회수를 1 올리고 올린 값을 돌려준다. 한 문장이라 동시 요청에서도 빠지지 않는다.
UPDATE posts p
SET view_count = p.view_count + 1
FROM members m
WHERE p.id = sqlc.arg('id') AND p.deleted_at IS NULL AND m.id = p.author_id
RETURNING p.id, p.title, p.body, m.nickname AS author_nickname, p.created_at, p.updated_at, p.view_count;

-- name: CreatePost :one
-- 게시글을 넣고 ID를 돌려준다. 조회수와 작성 시각은 DB 기본값이다.
INSERT INTO posts (author_id, title, body)
VALUES (sqlc.arg('author_id'), sqlc.arg('title'), sqlc.arg('body'))
RETURNING id;
