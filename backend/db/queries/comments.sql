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
-- 게시글 행을 잠가, 진행 중인 게시글 삭제가 있으면 기다렸다가 다시 본다.
INSERT INTO comments (post_id, author_id, body)
SELECT p.id, sqlc.arg('author_id'), sqlc.arg('body')
FROM posts p
WHERE p.id = sqlc.arg('post_id') AND p.deleted_at IS NULL
FOR SHARE
RETURNING id;

-- name: GetComment :one
-- 삭제되지 않은 게시글의 삭제되지 않은 댓글만 읽는다.
SELECT c.post_id, c.author_id
FROM comments c JOIN posts p ON p.id = c.post_id
WHERE c.id = sqlc.arg('id') AND c.deleted_at IS NULL AND p.deleted_at IS NULL;

-- name: DeleteComment :one
-- 삭제되지 않은 댓글에 deleted_at을 기록하고, log면 지운 행에 대해서만 운영 로그를 넣는다. 지운 행 수를 돌려준다.
WITH deleted AS (
  UPDATE comments SET deleted_at = now()
  WHERE comments.id = sqlc.arg('comment_id') AND comments.deleted_at IS NULL
  RETURNING comments.id
), logged AS (
  INSERT INTO admin_logs (admin_id, action, comment_id)
  SELECT sqlc.arg('admin_id'), 'delete_comment', d.id FROM deleted d
  WHERE sqlc.arg('log')::boolean
)
SELECT count(*) FROM deleted;
