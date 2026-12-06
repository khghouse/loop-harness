-- 회원, 게시글, 댓글 테이블. 제약의 원본은 docs/specs/community-board/post-reading/data-model.md다.
-- 길이 제약은 바이트가 아니라 글자 수(char_length)로 건다.

-- +goose Up
CREATE TABLE members (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         text        NOT NULL UNIQUE,
    nickname      text        NOT NULL UNIQUE CHECK (char_length(nickname) BETWEEN 2 AND 12),
    password_hash text        NOT NULL,
    role          text        NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE posts (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    author_id  bigint      NOT NULL REFERENCES members (id),
    title      text        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 50),
    body       text        NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
    view_count integer     NOT NULL DEFAULT 0 CHECK (view_count >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz,
    deleted_at timestamptz
);

-- 목록: 삭제되지 않은 게시글을 최신순으로 읽는다.
CREATE INDEX posts_list_idx ON posts (created_at DESC, id DESC) WHERE deleted_at IS NULL;

CREATE TABLE comments (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    post_id    bigint      NOT NULL REFERENCES posts (id),
    author_id  bigint      NOT NULL REFERENCES members (id),
    body       text        NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
    created_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

-- 목록의 게시글별 댓글 수 집계.
CREATE INDEX comments_post_id_idx ON comments (post_id);

-- +goose Down
DROP TABLE comments;
DROP TABLE posts;
DROP TABLE members;
