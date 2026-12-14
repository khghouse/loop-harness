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
  sql("TRUNCATE sessions, login_attempts, comments, posts, members RESTART IDENTITY CASCADE;");
}

// memberPassword의 Argon2id PHC 해시. backend/internal/auth.HashPassword("hiking2026")로 미리 계산했다.
export const memberPassword = "hiking2026";
const memberPasswordHash =
  "$argon2id$v=19$m=19456,t=2,p=1$W7gZbi+H4dImyIOkg5P/UA$yMamSxDOepMRZAtmJmp8OlpEflvzv2NcJFZTDPApoIo";

// memberPassword로 로그인할 수 있는 회원을 넣고 ID를 돌려준다. email, nickname은 정규화된 값으로 넘긴다.
export function insertMember(email: string, nickname: string): number {
  // psql은 RETURNING 값 다음 줄에 명령 태그(INSERT 0 1)를 찍으므로 첫 줄만 읽는다.
  const out = sql(`
    INSERT INTO members (email, nickname, password_hash)
      VALUES ('${email}', '${nickname}', '${memberPasswordHash}') RETURNING id;
  `);
  return Number(out.trim().split("\n")[0]);
}

// 잠긴 이메일의 잠금 시간을 지나게 한다(lockedUntil을 과거로).
export function expireLock(email: string) {
  sql(`UPDATE login_attempts SET locked_until = now() - interval '1 second' WHERE email = '${email}';`);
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

export function postCount(): number {
  return Number(sql("SELECT count(*) FROM posts;").trim());
}

// 회원의 세션을 모두 지워 작성 중 세션 만료를 흉내 낸다.
export function deleteSessions(email: string) {
  sql(`DELETE FROM sessions WHERE member_id = (SELECT id FROM members WHERE email = '${email}');`);
}
