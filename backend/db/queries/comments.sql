-- name: ListComments :many
-- 게시글의 삭제되지 않은 댓글 전체를 오래된 순(같으면 ID 순)으로 읽는다(data-model.md Comment "열람 순서").
SELECT c.id, c.author_id, m.nickname AS author_nickname, c.body, c.created_at
FROM comments c
JOIN members m ON m.id = c.author_id
WHERE c.post_id = sqlc.arg('post_id') AND c.deleted_at IS NULL
ORDER BY c.created_at, c.id;

-- name: PostExists :one
-- 삭제되지 않은 게시글이 있는지.
SELECT EXISTS (SELECT 1 FROM posts WHERE id = sqlc.arg('id') AND deleted_at IS NULL);

-- name: CreateComment :one
-- 삭제되지 않은 게시글일 때만 댓글을 넣고 ID를 돌려준다. 게시글이 없으면 행이 없다.
INSERT INTO comments (post_id, author_id, body)
SELECT p.id, sqlc.arg('author_id'), sqlc.arg('body')
FROM posts p
WHERE p.id = sqlc.arg('post_id') AND p.deleted_at IS NULL
RETURNING id;
