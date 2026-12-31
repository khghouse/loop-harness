-- name: ListPosts :many
-- 삭제되지 않은 게시글을 sort(latest, views, comments)의 순서로 한 페이지 읽는다. 댓글 수는 삭제되지 않은 댓글만 센다.
-- q가 빈 문자열이 아니면 field(all, title, author)의 대상에 q가 든 글만 읽는다(post-search data-model.md "일치 규칙").
SELECT
    p.id,
    p.title,
    m.nickname AS author_nickname,
    p.created_at,
    p.view_count,
    cc.n::integer AS comment_count
FROM posts p
JOIN members m ON m.id = p.author_id
CROSS JOIN LATERAL (SELECT count(*) AS n FROM comments c WHERE c.post_id = p.id AND c.deleted_at IS NULL) cc
WHERE p.deleted_at IS NULL
  -- strpos로 글자 그대로 비교한다. LIKE와 달리 %, _, \를 패턴으로 해석하지 않는다. lower로 영문 대소문자를 무시한다.
  AND (
    sqlc.arg('q')::text = ''
    OR (sqlc.arg('field')::text IN ('all', 'title') AND strpos(lower(p.title), lower(sqlc.arg('q')::text)) > 0)
    OR (sqlc.arg('field')::text = 'all' AND strpos(lower(p.body), lower(sqlc.arg('q')::text)) > 0)
    OR (sqlc.arg('field')::text = 'author' AND strpos(lower(m.nickname), lower(sqlc.arg('q')::text)) > 0)
  )
-- 고른 정렬의 값이 같으면 최신순이다(post-sort data-model.md 정렬 조건 "순서 규칙"). 고르지 않은 CASE는 모두 NULL이라 순서에 영향이 없다.
ORDER BY
    CASE WHEN sqlc.arg('sort')::text = 'views' THEN p.view_count END DESC,
    CASE WHEN sqlc.arg('sort')::text = 'comments' THEN cc.n END DESC,
    p.created_at DESC, p.id DESC
LIMIT sqlc.arg('limit')::integer OFFSET sqlc.arg('offset')::integer;

-- name: CountPosts :one
-- 삭제되지 않은 게시글 수. 검색 조건은 ListPosts와 같다. 작성자 조건을 보려고 members와 조인한다.
SELECT count(*)::integer
FROM posts p
JOIN members m ON m.id = p.author_id
WHERE p.deleted_at IS NULL
  -- strpos로 글자 그대로 비교한다. LIKE와 달리 %, _, \를 패턴으로 해석하지 않는다. lower로 영문 대소문자를 무시한다.
  AND (
    sqlc.arg('q')::text = ''
    OR (sqlc.arg('field')::text IN ('all', 'title') AND strpos(lower(p.title), lower(sqlc.arg('q')::text)) > 0)
    OR (sqlc.arg('field')::text = 'all' AND strpos(lower(p.body), lower(sqlc.arg('q')::text)) > 0)
    OR (sqlc.arg('field')::text = 'author' AND strpos(lower(m.nickname), lower(sqlc.arg('q')::text)) > 0)
  );

-- name: ViewPost :one
-- 삭제되지 않은 게시글의 조회수를 1 올리고 올린 값을 돌려준다. 한 문장이라 동시 요청에서도 빠지지 않는다.
UPDATE posts p
SET view_count = p.view_count + 1
FROM members m
WHERE p.id = sqlc.arg('id') AND p.deleted_at IS NULL AND m.id = p.author_id
RETURNING p.id, p.author_id, p.title, p.body, m.nickname AS author_nickname, p.created_at, p.updated_at, p.view_count;

-- name: CreatePost :one
-- 게시글을 넣고 ID를 돌려준다. 조회수와 작성 시각은 DB 기본값이다.
INSERT INTO posts (author_id, title, body)
VALUES (sqlc.arg('author_id'), sqlc.arg('title'), sqlc.arg('body'))
RETURNING id;

-- name: GetPostForAuthor :one
-- 삭제되지 않은 게시글의 작성자와 제목, 내용을 읽는다. 수정, 삭제 권한 확인과 수정 화면의 처음 값에 쓴다. 조회수를 올리지 않는다.
SELECT author_id, title, body FROM posts WHERE id = sqlc.arg('id') AND deleted_at IS NULL;

-- name: UpdatePost :execrows
-- 삭제되지 않은 게시글의 제목과 내용을 바꾸고 수정 시각을 기록한다. 값이 같아도 기록한다. 바뀐 행 수를 돌려준다.
UPDATE posts
SET title = sqlc.arg('title'), body = sqlc.arg('body'), updated_at = now()
WHERE id = sqlc.arg('id') AND deleted_at IS NULL;

-- name: LockPost :exec
-- 게시글 행을 잠근다. 진행 중인 댓글 등록(CreateComment)이 끝날 때까지 기다린다.
SELECT id FROM posts WHERE id = sqlc.arg('id') FOR UPDATE;

-- name: DeletePost :one
-- 삭제되지 않은 게시글에 deleted_at을 기록하고, 그 게시글의 게시됨 댓글에 같은 시각을 기록한다(data-model.md Post "상태 전이").
-- log면 지운 행에 대해서만 운영 로그 delete_post 한 행을 넣는다. 한 문장이라 모두 되거나 모두 안 된다. 지운 게시글 행 수를 돌려준다.
-- 같은 트랜잭션에서 LockPost를 먼저 부른다. 이 문장 안에서 기다리면 그사이 등록된 댓글이 보이지 않아 남는다.
WITH deleted AS (
  UPDATE posts SET deleted_at = now()
  WHERE posts.id = sqlc.arg('post_id') AND posts.deleted_at IS NULL
  RETURNING posts.id, posts.deleted_at
), deleted_comments AS (
  UPDATE comments SET deleted_at = d.deleted_at
  FROM deleted d
  WHERE comments.post_id = d.id AND comments.deleted_at IS NULL
), logged AS (
  INSERT INTO admin_logs (admin_id, action, post_id)
  SELECT sqlc.arg('admin_id'), 'delete_post', d.id FROM deleted d
  WHERE sqlc.arg('log')::boolean
)
SELECT count(*) FROM deleted;
