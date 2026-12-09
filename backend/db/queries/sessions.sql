-- name: GetSessionMember :one
-- 유효한 세션(data-model.md Session "유효한 세션")의 회원을 읽는다. 만료 판정은 DB 시각으로 한다.
SELECT m.id, m.nickname
FROM sessions s
JOIN members m ON m.id = s.member_id
WHERE s.token_hash = sqlc.arg('token_hash') AND s.expires_at > now();
