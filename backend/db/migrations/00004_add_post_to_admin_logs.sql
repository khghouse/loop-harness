-- 운영 로그에 게시글 삭제를 더한다. 제약의 원본은 docs/specs/community-board/post-manage/data-model.md AdminLog다.
-- 00003의 이름 없는 CHECK는 PostgreSQL 기본 이름(admin_logs_action_check, admin_logs_check)으로 만들어졌다.

-- +goose Up
ALTER TABLE admin_logs ADD COLUMN post_id bigint REFERENCES posts (id);
ALTER TABLE admin_logs DROP CONSTRAINT admin_logs_action_check;
ALTER TABLE admin_logs DROP CONSTRAINT admin_logs_check;
ALTER TABLE admin_logs ADD CONSTRAINT admin_logs_action_check CHECK (action IN ('delete_comment', 'delete_post'));
ALTER TABLE admin_logs ADD CONSTRAINT admin_logs_target_check CHECK (
    (action = 'delete_comment' AND comment_id IS NOT NULL AND post_id IS NULL)
    OR (action = 'delete_post' AND post_id IS NOT NULL AND comment_id IS NULL)
);

-- +goose Down
-- delete_post 행이 있으면 아래 CHECK에 맞지 않아 실패한다(data-model.md AdminLog의 Down 조건).
ALTER TABLE admin_logs DROP CONSTRAINT admin_logs_target_check;
ALTER TABLE admin_logs DROP CONSTRAINT admin_logs_action_check;
ALTER TABLE admin_logs ADD CONSTRAINT admin_logs_action_check CHECK (action IN ('delete_comment'));
ALTER TABLE admin_logs ADD CONSTRAINT admin_logs_check CHECK (action <> 'delete_comment' OR comment_id IS NOT NULL);
ALTER TABLE admin_logs DROP COLUMN post_id;
