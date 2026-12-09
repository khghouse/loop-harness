-- name: CheckMemberDuplicates :one
-- 정규화한 이메일과 닉네임이 이미 쓰이는지 본다(Member.email, Member.nickname).
SELECT
    EXISTS (SELECT 1 FROM members m WHERE m.email = sqlc.arg('email')::text) AS email_taken,
    EXISTS (SELECT 1 FROM members m WHERE m.nickname = sqlc.arg('nickname')::text) AS nickname_taken;

-- name: CreateMember :one
-- 회원을 넣는다. role은 DB 기본값(member)을 쓴다.
INSERT INTO members (email, nickname, password_hash)
VALUES (sqlc.arg('email'), sqlc.arg('nickname'), sqlc.arg('password_hash'))
RETURNING id, nickname;

-- name: GetMemberByEmail :one
-- 정규화한 이메일로 로그인할 회원을 읽는다.
SELECT id, nickname, password_hash FROM members WHERE email = sqlc.arg('email');
