-- 세션과 로그인 실패 기록 테이블, 회원 이메일 길이 제약.
-- 제약의 원본은 docs/specs/community-board/member-auth/data-model.md다(Member.email, Session, LoginAttempt).

-- +goose Up
ALTER TABLE members ADD CONSTRAINT members_email_length CHECK (char_length(email) <= 100);

CREATE TABLE sessions (
    token_hash bytea       PRIMARY KEY,
    member_id  bigint      NOT NULL REFERENCES members (id),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);

CREATE TABLE login_attempts (
    email        text        PRIMARY KEY,
    failed_count integer     NOT NULL DEFAULT 0 CHECK (failed_count BETWEEN 0 AND 4),
    locked_until timestamptz
);

-- +goose Down
DROP TABLE login_attempts;
DROP TABLE sessions;
ALTER TABLE members DROP CONSTRAINT members_email_length;
