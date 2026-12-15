-- name: GetSessionMember :one
-- 유효한 세션(data-model.md Session "유효한 세션")의 회원을 읽는다. 만료 판정은 DB 시각으로 한다.
SELECT m.id, m.nickname, m.role
FROM sessions s
JOIN members m ON m.id = s.member_id
WHERE s.token_hash = sqlc.arg('token_hash') AND s.expires_at > now();

-- name: CreateSession :exec
-- 세션을 넣는다. 만료 시각은 여기서만 계산한다(docs ADR-0009).
INSERT INTO sessions (token_hash, member_id, expires_at)
VALUES (sqlc.arg('token_hash'), sqlc.arg('member_id'), now() + interval '24 hours');
