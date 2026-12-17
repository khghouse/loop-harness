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
  sql("TRUNCATE admin_logs, sessions, login_attempts, comments, posts, members RESTART IDENTITY CASCADE;");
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

// memberPassword로 로그인할 수 있는 관리자를 넣고 ID를 돌려준다.
export function insertAdmin(email: string, nickname: string): number {
  const id = insertMember(email, nickname);
  sql(`UPDATE members SET role = 'admin' WHERE id = ${id};`);
  return id;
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

// 작성자와 작성 시각(UTC 문자열)을 정해 댓글을 넣고 ID를 돌려준다. body는 작은따옴표를 쓰지 않는다.
export function insertComment(postId: number, authorId: number, body: string, createdAt = baseTime): number {
  const out = sql(`
    INSERT INTO comments (post_id, author_id, body, created_at)
      VALUES (${postId}, ${authorId}, E'${body.replaceAll("\n", "\\n")}', timestamptz '${createdAt}') RETURNING id;
  `);
  return Number(out.trim().split("\n")[0]);
}

// 댓글 하나를 삭제됨으로 바꾼다(그사이 다른 곳에서 지운 경우).
export function deleteComment(commentId: number) {
  sql(`UPDATE comments SET deleted_at = now() WHERE id = ${commentId};`);
}

// 게시글의 삭제되지 않은 댓글 수.
export function commentCount(postId: number): number {
  return Number(sql(`SELECT count(*) FROM comments WHERE post_id = ${postId} AND deleted_at IS NULL;`).trim());
}

export function commentDeleted(commentId: number): boolean {
  return sql(`SELECT deleted_at IS NOT NULL FROM comments WHERE id = ${commentId};`).trim() === "t";
}

// 운영 로그를 ID 순으로 읽는다. 비어 있는 commentId, postId는 undefined라 toEqual에서 없는 것과 같다.
export function adminLogs(): { adminId: number; action: string; commentId?: number; postId?: number }[] {
  return sql("SELECT admin_id, action, comment_id, post_id FROM admin_logs ORDER BY id;")
    .trim()
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => {
      const [adminId, action, commentId, postId] = line.split("|");
      return {
        adminId: Number(adminId),
        action,
        commentId: commentId ? Number(commentId) : undefined,
        postId: postId ? Number(postId) : undefined,
      };
    });
}

// 작성자, 제목, 내용을 정해 게시글을 넣고 ID를 돌려준다. 작성 시각은 baseTime이다.
// title, body는 달러 인용 문자열로 넣으므로 "$p$"를 쓰지 않는다.
export function insertPost(authorId: number, title: string, body: string): number {
  const out = sql(`
    INSERT INTO posts (author_id, title, body, created_at)
      VALUES (${authorId}, $p$${title}$p$, $p$${body}$p$, timestamptz '${baseTime}') RETURNING id;
  `);
  return Number(out.trim().split("\n")[0]);
}

export function postDeleted(postId: number): boolean {
  return sql(`SELECT deleted_at IS NOT NULL FROM posts WHERE id = ${postId};`).trim() === "t";
}

// 게시글을 삭제됨으로 바꾼다(그사이 다른 곳에서 지운 경우).
export function deletePost(postId: number) {
  sql(`UPDATE posts SET deleted_at = now() WHERE id = ${postId};`);
}

// 게시글의 삭제된 댓글 수.
export function deletedCommentCount(postId: number): number {
  return Number(sql(`SELECT count(*) FROM comments WHERE post_id = ${postId} AND deleted_at IS NOT NULL;`).trim());
}
