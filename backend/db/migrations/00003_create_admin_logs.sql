-- 운영 로그 테이블. 제약의 원본은 docs/specs/community-board/comments/data-model.md AdminLog다.

-- +goose Up
CREATE TABLE admin_logs (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    admin_id   bigint      NOT NULL REFERENCES members (id),
    action     text        NOT NULL CHECK (action IN ('delete_comment')),
    comment_id bigint      REFERENCES comments (id),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (action <> 'delete_comment' OR comment_id IS NOT NULL)
);

-- +goose Down
DROP TABLE admin_logs;
