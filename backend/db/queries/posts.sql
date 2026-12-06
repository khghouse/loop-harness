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
