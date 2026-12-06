import { execFileSync } from "node:child_process";
import path from "node:path";

// E2E DB에 SQL로 데이터를 넣는 도우미(docs ADR-0007). 서버와 같은 DB를 쓰도록 이름을 E2E_DATABASE_URL에서 읽는다.
const databaseURL =
  process.env.E2E_DATABASE_URL ??
  "postgres://community_board:community_board@localhost:5432/community_board_e2e";
const dbName = new URL(databaseURL).pathname.slice(1);
const repoRoot = path.resolve(__dirname, "../..");

// 게시글 작성 시각의 기준(UTC). n번째 글은 기준 + n시간이다.
export const baseTime = "2026-11-01 00:00:00+00";

export function sql(query: string): string {
  return execFileSync(
    "docker",
    ["compose", "exec", "-T", "db", "psql", "-U", "community_board", "-d", dbName, "-v", "ON_ERROR_STOP=1", "-tA"],
    { cwd: repoRoot, input: query, encoding: "utf8" },
  );
}

export function resetDb() {
  sql("TRUNCATE comments, posts, members RESTART IDENTITY CASCADE;");
}

// 회원 "작성자1"과 게시글 count개를 넣는다. n번째 글(ID n): 제목 "게시글 n", 본문 "본문 n", 조회수 n.
export function seedPosts(count: number) {
  sql(`
    INSERT INTO members (email, nickname, password_hash) VALUES ('writer@example.com', '작성자1', 'x');
    INSERT INTO posts (author_id, title, body, view_count, created_at)
      SELECT 1, '게시글 ' || n, '본문 ' || n, n, timestamptz '${baseTime}' + n * interval '1 hour'
      FROM generate_series(1, ${count}) n;
  `);
}

export function addComments(postId: number, count: number, deleted = false) {
  sql(`
    INSERT INTO comments (post_id, author_id, body, deleted_at)
      SELECT ${postId}, 1, '댓글', ${deleted ? "now()" : "NULL"} FROM generate_series(1, ${count});
  `);
}

export function viewCount(postId: number): number {
  return Number(sql(`SELECT view_count FROM posts WHERE id = ${postId};`).trim());
}
