import { expect, type Page, test } from "@playwright/test";

import { logIn } from "./auth";
import {
  adminLogs,
  commentCount,
  commentDeleted,
  deleteComment,
  deleteSessions,
  insertAdmin,
  insertComment,
  insertMember,
  memberPassword,
  resetDb,
  seedPosts,
  sql,
  viewCount,
} from "./db";
import { waitForQuiet } from "./quiet";

const email = "minji@example.com";
const nickname = "푸른고래";
const loginPath = /\/login\?next=%2Fposts%2F1$/;

test.beforeEach(() => {
  resetDb();
});

function commentSection(page: Page) {
  return page.getByRole("region", { name: /^댓글 \d+$/ });
}

function commentHeading(page: Page, n: number) {
  return page.getByRole("heading", { level: 2, name: `댓글 ${n}` });
}

function commentInput(page: Page) {
  return page.getByRole("textbox", { name: "댓글 입력" });
}

function submitButton(page: Page) {
  return commentSection(page).getByRole("button", { name: "등록" });
}

// 목록에서 게시글 제목을 눌러 상세를 연다.
async function openPost(page: Page, title: string) {
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByRole("article").getByRole("heading", { level: 1, name: title })).toBeVisible();
}

// 목록에서 게시글 행의 댓글 수 표시([n])를 본다.
function listRow(page: Page, title: string) {
  return page.getByRole("row").filter({ has: page.getByRole("link", { name: title }) });
}

test("댓글을 등록하면 목록 맨 아래에 보이고 댓글 수가 1 는다", async ({ page }) => {
  seedPosts(1);
  insertComment(1, 1, "첫 댓글", "2026-11-02 00:00:00+00");
  insertComment(1, 1, "둘째 댓글", "2026-11-02 01:00:00+00");
  insertMember(email, nickname);
  await logIn(page, email, nickname);
  await openPost(page, "게시글 1");

  await expect(commentHeading(page, 2)).toBeVisible();
  const article = page.getByRole("article");
  await expect(article).toContainText("조회 2");

  await commentInput(page).fill("새 댓글 첫 줄\n둘째 줄");
  await submitButton(page).click();

  await expect(commentHeading(page, 3)).toBeVisible();
  const items = commentSection(page).getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.last()).toContainText(nickname);
  await expect(items.last().getByText("새 댓글 첫 줄")).toHaveText(/^새 댓글 첫 줄\n둘째 줄$/, { useInnerText: true });
  await expect(commentInput(page)).toHaveValue("");
  await expect(commentSection(page).getByText("0 / 500")).toBeVisible();
  // 상세를 다시 부르지 않아 조회수가 그대로다(plan.md 3절 "응답에 댓글 전체").
  await expect(article).toContainText("조회 2");
  await waitForQuiet(page);
  expect(viewCount(1)).toBe(2);
  // 자기 댓글에만 삭제 버튼이 있다.
  const deleteButtons = commentSection(page).getByRole("button", { name: /님의 댓글 삭제$/ });
  await expect(deleteButtons).toHaveCount(1);
  await expect(items.last().getByRole("button", { name: `${nickname} 님의 댓글 삭제` })).toBeVisible();

  await page.getByRole("link", { name: "목록으로" }).click();
  await expect(listRow(page, "게시글 1")).toContainText("[3]");

  // 뒤로 가기로 돌아온 상세는 떠나기 전 상태이고 조회수가 그대로다(plan.md 3절 "목록의 댓글 수").
  await page.goBack();
  await expect(page).toHaveURL(/\/posts\/1$/);
  await expect(commentHeading(page, 3)).toBeVisible();
  await expect(items.last()).toContainText("새 댓글 첫 줄");
  await expect(article).toContainText("조회 2");

  // 로그인 직후의 목록으로 돌아가도 [3]이다.
  await page.goBack();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(listRow(page, "게시글 1")).toContainText("[3]");
  await waitForQuiet(page);
  expect(viewCount(1)).toBe(2);
});

test("등록한 상세에서 바로 뒤로 가도 목록의 댓글 수가 바뀌어 있고, 앞으로 가면 상세가 그대로다", async ({ page }) => {
  seedPosts(1);
  insertComment(1, 1, "첫 댓글");
  insertMember(email, nickname);
  await logIn(page, email, nickname);
  await expect(listRow(page, "게시글 1")).toContainText("[1]");
  await openPost(page, "게시글 1");

  await commentInput(page).fill("새 댓글");
  await submitButton(page).click();
  await expect(commentHeading(page, 2)).toBeVisible();

  // 상세를 다시 부르지 않고 목록의 [n]을 바꾼다(plan.md 3절 "목록의 댓글 수").
  await page.goBack();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(listRow(page, "게시글 1")).toContainText("[2]");

  await page.goForward();
  await expect(page).toHaveURL(/\/posts\/1$/);
  await expect(commentHeading(page, 2)).toBeVisible();
  await expect(page.getByRole("article")).toContainText("조회 2");
  await waitForQuiet(page);
  expect(viewCount(1)).toBe(2);

  // 머리글로 새로 연 목록은 서버 값이다.
  await page.getByRole("banner").getByRole("link").first().click();
  await expect(listRow(page, "게시글 1")).toContainText("[2]");
});

test("한 번 연 글도 목록을 새로 받으면 그사이 남이 바꾼 댓글 수가 보인다", async ({ page }) => {
  seedPosts(25);
  insertComment(25, 1, "첫 댓글");
  insertComment(25, 1, "둘째 댓글");
  const row = listRow(page, "게시글 25");
  const openAndBack = async (n: number) => {
    await row.getByRole("link").click();
    await expect(commentHeading(page, n)).toBeVisible();
    await page.goBack();
    await expect(row).toContainText(`[${n}]`);
  };
  await page.goto("/");
  await openAndBack(2);

  // 정렬
  insertComment(25, 1, "셋째 댓글");
  await page.getByRole("navigation", { name: "정렬" }).getByRole("link", { name: "댓글순", exact: true }).click();
  await expect(page).toHaveURL(/sort=comments/);
  await expect(row).toContainText("[3]");

  // 페이지
  await openAndBack(3);
  insertComment(25, 1, "넷째 댓글");
  const pager = page.getByRole("navigation", { name: "페이지 이동" });
  await pager.getByRole("link", { name: "2페이지", exact: true }).click();
  await expect(row).toHaveCount(0);
  await pager.getByRole("link", { name: "1페이지", exact: true }).click();
  await expect(row).toContainText("[4]");

  // 검색. 모두 지워졌으면 [n]이 없다(CB-D-013).
  await openAndBack(4);
  sql("UPDATE comments SET deleted_at = now() WHERE post_id = 25");
  await page.getByLabel("검색어").fill("게시글 25");
  await page.getByRole("button", { name: "검색", exact: true }).click();
  await expect(page).toHaveURL(/q=/);
  await expect(row).toHaveCount(1);
  await expect(row).not.toContainText("[");
});

test("방문자는 댓글 30개를 오래된 순으로 모두 본다", async ({ page }) => {
  seedPosts(2);
  // 넣는 순서와 작성 시각 순서가 다르다. i번째 댓글은 (i*7 mod 30)분에 썼다.
  const minutes = Array.from({ length: 30 }, (_, i) => (i * 7) % 30);
  minutes.forEach((m, i) => {
    insertComment(1, 1, `댓글 본문 ${i}`, `2026-11-02 00:${String(m).padStart(2, "0")}:00+00`);
  });
  const expected = minutes
    .map((m, i) => ({ m, body: `댓글 본문 ${i}` }))
    .sort((a, b) => a.m - b.m)
    .map((c) => c.body);

  await page.goto("/");
  await openPost(page, "게시글 1");

  await expect(commentHeading(page, 30)).toBeVisible();
  const items = commentSection(page).getByRole("listitem");
  await expect(items).toHaveCount(30);
  for (const [i, body] of expected.entries()) {
    await expect(items.nth(i)).toContainText(body);
  }
  await expect(commentSection(page).getByRole("navigation")).toHaveCount(0);
  await expect(commentSection(page).getByRole("button", { name: /님의 댓글 삭제$/ })).toHaveCount(0);

  await page.getByRole("link", { name: "목록으로" }).click();
  await openPost(page, "게시글 2");
  await expect(commentHeading(page, 0)).toBeVisible();
  await expect(commentSection(page).getByRole("list")).toHaveCount(0);
});

test("비었거나 공백만 있는 댓글은 등록되지 않고 500자를 넘겨 입력할 수 없다", async ({ page }) => {
  seedPosts(1);
  insertMember(email, nickname);
  await logIn(page, email, nickname);
  await openPost(page, "게시글 1");
  const input = commentInput(page);

  await submitButton(page).click();
  await expect(input).toBeFocused();
  await expect(commentHeading(page, 0)).toBeVisible();
  expect(commentCount(1)).toBe(0);

  await input.fill(" \n ");
  await submitButton(page).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue(" \n ");
  await expect(commentHeading(page, 0)).toBeVisible();
  expect(commentCount(1)).toBe(0);

  await input.fill("가".repeat(501));
  await expect(input).toHaveValue("가".repeat(500));
  await expect(commentSection(page).getByText("500 / 500")).toBeVisible();

  // 이모지는 UTF-16 두 단위지만 한 글자로 센다.
  await input.fill("🏔".repeat(501));
  await expect(input).toHaveValue("🏔".repeat(500));
  await expect(commentSection(page).getByText("500 / 500")).toBeVisible();
  await submitButton(page).click();
  await expect(commentHeading(page, 1)).toBeVisible();
  expect(commentCount(1)).toBe(1);

  // 입력하는 대로 글자 수가 바뀐다(CB-FR-026).
  await input.pressSequentially("가");
  await expect(commentSection(page).getByText("1 / 500")).toBeVisible();
  await input.pressSequentially("나");
  await expect(commentSection(page).getByText("2 / 500")).toBeVisible();
});

test("방문자가 댓글을 쓰려 하면 로그인 화면으로 가고 로그인하면 상세로 돌아온다", async ({ page }) => {
  seedPosts(1);
  insertMember(email, nickname);
  await page.goto("/");
  await openPost(page, "게시글 1");
  await expect(commentInput(page)).toHaveCount(0);

  await commentSection(page).getByRole("link", { name: /^댓글 입력 댓글을 쓰려면 로그인해 주세요/ }).click();
  await expect(page).toHaveURL(loginPath);

  await page.goBack();
  await commentSection(page).getByRole("link", { name: "등록", exact: true }).click();
  await expect(page).toHaveURL(loginPath);

  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(memberPassword);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/posts\/1$/);
  await expect(page.getByRole("banner")).toContainText(`${nickname} 님`);
  await expect(commentInput(page)).toBeVisible();
});

test("등록 중 세션이 만료되면 로그인 화면으로 간다", async ({ page }) => {
  seedPosts(1);
  insertMember(email, nickname);
  await logIn(page, email, nickname);
  await openPost(page, "게시글 1");

  deleteSessions(email);
  await commentInput(page).fill("댓글");
  await submitButton(page).click();
  await expect(page).toHaveURL(loginPath);
  expect(commentCount(1)).toBe(0);
  await expectVisitorAndNoExtraView(page, 1, 2);
});

// 세션 만료로 로그인 화면에 온 뒤: 머리글은 방문자이고, 뒤로 가도 상세 조회수가 오르지 않는다(CB-D-015).
async function expectVisitorAndNoExtraView(page: Page, postId: number, views: number) {
  await expect(page.getByRole("banner").getByRole("link", { name: "로그인" })).toBeVisible();
  await page.goBack();
  await expect(page).not.toHaveURL(/\/login/);
  await waitForQuiet(page);
  expect(viewCount(postId)).toBe(views);
}

test("등록하는 동안 버튼이 꺼지고, 예상하지 못한 응답이면 입력이 그대로 남는다", async ({ page }) => {
  seedPosts(1);
  insertMember(email, nickname);
  await logIn(page, email, nickname);
  await openPost(page, "게시글 1");

  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/posts/1/comments", async (route) => {
    await gate;
    await route.continue();
  });
  await commentInput(page).fill("첫 댓글");
  await submitButton(page).click();
  await expect(submitButton(page)).toBeDisabled();
  release();
  await expect(commentHeading(page, 1)).toBeVisible();
  await expect(submitButton(page)).toBeEnabled();

  await page.unroute("**/api/posts/1/comments");
  await page.route("**/api/posts/1/comments", (route) => route.fulfill({ status: 500, json: { message: "서버 오류" } }));
  await commentInput(page).fill("둘째 댓글");
  await submitButton(page).click();
  await expect(submitButton(page)).toBeEnabled();
  await expect(commentInput(page)).toHaveValue("둘째 댓글");
  await expect(commentHeading(page, 1)).toBeVisible();
  expect(commentCount(1)).toBe(1);
});

const bEmail = "b@example.com";
const bNickname = "회원B";
const adminEmail = "admin@example.com";
const adminNickname = "관리자";
const postTitle = "A의 글";

// 회원 A(푸른고래, ID 1), B(ID 2), 관리자(ID 3)와 A가 쓴 게시글(ID 1, 조회수 0), A, B, 관리자 순의 댓글을 넣는다.
function seedDeleteFixture() {
  const aId = insertMember(email, nickname);
  insertMember(bEmail, bNickname);
  insertAdmin(adminEmail, adminNickname);
  sql(`INSERT INTO posts (author_id, title, body) VALUES (${aId}, '${postTitle}', '본문');`);
  return {
    a: insertComment(1, 1, "A의 댓글", "2026-11-02 00:00:00+00"),
    b: insertComment(1, 2, "B의 댓글", "2026-11-02 01:00:00+00"),
    admin: insertComment(1, 3, "관리자의 댓글", "2026-11-02 02:00:00+00"),
  };
}

function deleteButton(page: Page, author: string) {
  return commentSection(page).getByRole("button", { name: `${author} 님의 댓글 삭제` });
}

function allDeleteButtons(page: Page) {
  return commentSection(page).getByRole("button", { name: /님의 댓글 삭제$/ });
}

function deleteDialog(page: Page) {
  return page.getByRole("alertdialog", { name: "댓글을 삭제할까요?" });
}

function confirmButton(page: Page) {
  return deleteDialog(page).getByRole("button", { name: "삭제", exact: true });
}

async function openFixturePost(page: Page) {
  await openPost(page, postTitle);
  await expect(commentHeading(page, 3)).toBeVisible();
}

test("자기 댓글을 삭제하고 확인하면 사라지고 댓글 수가 1 준다", async ({ page }) => {
  const ids = seedDeleteFixture();
  await logIn(page, email, nickname);
  await expect(listRow(page, postTitle)).toContainText("[3]");
  await openFixturePost(page);
  const article = page.getByRole("article");
  await expect(article).toContainText("조회 1");
  const own = deleteButton(page, nickname);

  await own.click();
  await expect(deleteDialog(page)).toBeVisible();
  await expect(deleteDialog(page)).toHaveAccessibleDescription("삭제한 댓글은 되돌릴 수 없어요.");
  await expect(deleteDialog(page).getByRole("button", { name: "취소" })).toBeFocused();
  await deleteDialog(page).getByRole("button", { name: "취소" }).click();
  await expect(deleteDialog(page)).toBeHidden();
  await expect(own).toBeFocused();
  await expect(commentHeading(page, 3)).toBeVisible();

  await own.click();
  await expect(deleteDialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(deleteDialog(page)).toBeHidden();
  await expect(own).toBeFocused();
  expect(commentDeleted(ids.a)).toBe(false);

  await own.click();
  await confirmButton(page).click();
  await expect(deleteDialog(page)).toBeHidden();
  await expect(commentHeading(page, 2)).toBeFocused();
  await expect(commentSection(page).getByRole("listitem")).toHaveCount(2);
  await expect(commentSection(page)).not.toContainText("A의 댓글");
  await expect(article).toContainText("조회 1");
  expect(commentDeleted(ids.a)).toBe(true);
  expect(adminLogs()).toEqual([]);
  await waitForQuiet(page);
  expect(viewCount(1)).toBe(1);

  await page.getByRole("link", { name: "목록으로" }).click();
  await expect(listRow(page, postTitle)).toContainText("[2]");
  // 바로 뒤로 간 목록도 바뀐 값이다(plan.md 3절 "목록의 댓글 수").
  await page.goBack();
  await expect(commentHeading(page, 2)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(listRow(page, postTitle)).toContainText("[2]");
});

test("일반 회원에게는 남의 댓글 삭제 버튼이 보이지 않는다", async ({ page }) => {
  seedDeleteFixture();
  await page.goto("/");
  await openFixturePost(page);
  await expect(allDeleteButtons(page)).toHaveCount(0);

  await logIn(page, email, nickname);
  await openFixturePost(page);
  await expect(allDeleteButtons(page)).toHaveCount(1);
  await expect(deleteButton(page, nickname)).toBeVisible();
  const items = commentSection(page).getByRole("listitem");
  await expect(items.nth(0).getByRole("button")).toHaveCount(1);
  await expect(items.nth(1).getByRole("button")).toHaveCount(0);
  await expect(items.nth(2).getByRole("button")).toHaveCount(0);
});

test("관리자가 남의 댓글을 삭제하면 사라지고 운영 로그가 남는다", async ({ page }) => {
  const ids = seedDeleteFixture();
  await logIn(page, adminEmail, adminNickname);
  await openFixturePost(page);
  await expect(allDeleteButtons(page)).toHaveCount(3);

  await deleteButton(page, bNickname).click();
  await confirmButton(page).click();
  await expect(commentHeading(page, 2)).toBeFocused();
  await expect(commentSection(page)).not.toContainText("B의 댓글");
  expect(commentDeleted(ids.b)).toBe(true);
  const want = [{ adminId: 3, action: "delete_comment", commentId: ids.b }];
  expect(adminLogs()).toEqual(want);

  // 관리자가 자기 댓글을 지우면 운영 로그가 늘지 않는다(CB-D-024).
  await deleteButton(page, adminNickname).click();
  await confirmButton(page).click();
  await expect(commentHeading(page, 1)).toBeFocused();
  expect(commentDeleted(ids.admin)).toBe(true);
  expect(adminLogs()).toEqual(want);
});

test("팝업을 연 사이 댓글이 지워졌으면 목록에서 빠지고, 세션이 만료됐으면 로그인 화면으로 간다", async ({ page }) => {
  const ids = seedDeleteFixture();
  await logIn(page, adminEmail, adminNickname);
  await openFixturePost(page);

  await deleteButton(page, bNickname).click();
  deleteComment(ids.b);
  await confirmButton(page).click();
  await expect(deleteDialog(page)).toBeHidden();
  await expect(commentHeading(page, 2)).toBeVisible();
  await expect(commentSection(page)).not.toContainText("B의 댓글");
  expect(adminLogs()).toEqual([]);

  await deleteButton(page, nickname).click();
  deleteSessions(adminEmail);
  await confirmButton(page).click();
  await expect(page).toHaveURL(loginPath);
  expect(commentDeleted(ids.a)).toBe(false);
  await expectVisitorAndNoExtraView(page, 1, 1);
});

test("확정하는 동안 팝업 버튼이 꺼지고, 예상하지 못한 응답이면 팝업이 닫히고 목록이 그대로다", async ({ page }) => {
  const ids = seedDeleteFixture();
  await logIn(page, email, nickname);
  await openFixturePost(page);

  await page.route("**/api/comments/*", (route) => route.fulfill({ status: 500, json: { message: "서버 오류" } }));
  await deleteButton(page, nickname).click();
  await confirmButton(page).click();
  await expect(deleteDialog(page)).toBeHidden();
  await expect(commentHeading(page, 3)).toBeVisible();
  await expect(deleteButton(page, nickname)).toBeVisible();
  expect(commentDeleted(ids.a)).toBe(false);
  await page.unroute("**/api/comments/*");

  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/comments/*", async (route) => {
    await gate;
    await route.continue();
  });
  await deleteButton(page, nickname).click();
  await confirmButton(page).click();
  await expect(confirmButton(page)).toBeDisabled();
  await expect(deleteDialog(page).getByRole("button", { name: "취소" })).toBeDisabled();
  release();
  await expect(commentHeading(page, 2)).toBeFocused();
  await expect(page.getByRole("link", { name: "목록으로" })).toBeVisible();
  await page.getByRole("link", { name: "목록으로" }).click();
  await expect(listRow(page, postTitle)).toContainText("[2]");
});

// 숨긴 상세(Activity)에 열린 팝업이 남으면, 돌아왔을 때 화면을 덮지 않고 Esc도 받지 않는 상자가 된다.
test("삭제 팝업을 연 채 뒤로 갔다가 앞으로 오면 팝업이 닫혀 있고 다시 열 수 있다", async ({ page }) => {
  const ids = seedDeleteFixture();
  await logIn(page, email, nickname);
  await openFixturePost(page);

  await deleteButton(page, nickname).click();
  await expect(deleteDialog(page)).toBeVisible();
  await page.goBack();
  await expect(listRow(page, postTitle)).toBeVisible();
  await page.goForward();
  await expect(commentHeading(page, 3)).toBeVisible();
  await expect(deleteDialog(page)).toBeHidden();

  await deleteButton(page, nickname).click();
  await expect(deleteDialog(page).getByRole("button", { name: "취소" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(deleteDialog(page)).toBeHidden();
  expect(commentDeleted(ids.a)).toBe(false);
});

// 응답이 오기 전후 어느 쪽에 돌아와도 팝업은 닫혀 있고, 앞 요청이 끝날 때까지 새 팝업을 열지 않는다.
test("댓글 삭제를 확정하고 떠났다가 응답 전에 돌아와도 잠긴 팝업이 뜨지 않는다", async ({ page }) => {
  const ids = seedDeleteFixture();
  const second = insertComment(1, 1, "A의 둘째 댓글", "2026-11-02 03:00:00+00");
  await logIn(page, email, nickname);
  await openPost(page, postTitle);
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/api/comments/${ids.a}`, async (route) => {
    await gate;
    await route.continue();
  });
  await deleteButton(page, nickname).first().click();
  await confirmButton(page).click();
  await expect(confirmButton(page)).toBeDisabled();
  await page.goBack();
  await expect(listRow(page, postTitle)).toBeVisible();
  await page.goForward();
  await expect(commentHeading(page, 4)).toBeVisible();

  await deleteButton(page, nickname).last().click();
  await expect(deleteDialog(page)).toBeHidden();
  // 응답도 떠나 있는 동안 받는다.
  await page.goBack();
  await expect(listRow(page, postTitle)).toBeVisible();
  const deleted = page.waitForResponse(`**/api/comments/${ids.a}`);
  release();
  await deleted;
  await page.goForward();
  await expect(commentHeading(page, 3)).toBeVisible();
  await expect(deleteDialog(page)).toBeHidden();

  await deleteButton(page, nickname).click();
  await expect(deleteDialog(page).getByRole("button", { name: "취소" })).toBeFocused();
  expect(commentDeleted(second)).toBe(false);
});

// 서버는 요청을 바로 처리하고 그 응답만 늦게 온다.
async function holdResponse(page: Page, url: string) {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let handled = () => {};
  const processed = new Promise<void>((resolve) => {
    handled = resolve;
  });
  await page.route(url, async (route) => {
    const response = await route.fetch();
    handled();
    await gate;
    await route.fulfill({ response });
  });
  return { processed, release };
}

test("등록 응답이 늦게 와도 그사이 지운 댓글이 다시 보이지 않고 이어 쓴 글이 남는다", async ({ page }) => {
  seedDeleteFixture();
  await logIn(page, email, nickname);
  await openFixturePost(page);
  const { processed, release } = await holdResponse(page, "**/api/posts/1/comments");

  await commentInput(page).fill("새 댓글");
  await submitButton(page).click();
  await processed;
  await commentInput(page).fill("새 댓글 이어서 쓴 댓글");
  await deleteButton(page, nickname).click();
  await confirmButton(page).click();
  await expect(commentSection(page).getByText("A의 댓글", { exact: true })).toHaveCount(0);

  release();
  await expect(submitButton(page)).toBeEnabled();
  await expect(commentSection(page).getByRole("listitem").last()).toContainText("새 댓글");
  await expect(commentHeading(page, 3)).toBeVisible();
  await expect(commentSection(page).getByText("A의 댓글", { exact: true })).toHaveCount(0);
  await expect(commentInput(page)).toHaveValue(" 이어서 쓴 댓글");
});

test("등록 응답이 늦게 와도 방금 등록하고 지운 댓글이 다시 보이지 않는다", async ({ page }) => {
  seedDeleteFixture();
  await logIn(page, email, nickname);
  await openFixturePost(page);
  const { processed, release } = await holdResponse(page, "**/api/posts/1/comments");

  await commentInput(page).fill("새 댓글");
  await submitButton(page).click();
  await processed;
  await commentInput(page).fill("고쳐 쓴 댓글");
  // 앞 댓글을 지운 응답으로 새 댓글이 먼저 보이고, 그 댓글을 또 지운다.
  await deleteButton(page, nickname).click();
  await confirmButton(page).click();
  await expect(commentSection(page).getByRole("listitem").last()).toContainText("새 댓글");
  await deleteButton(page, nickname).click();
  await confirmButton(page).click();
  await expect(commentHeading(page, 2)).toBeVisible();

  release();
  await expect(submitButton(page)).toBeEnabled();
  await expect(commentHeading(page, 2)).toBeVisible();
  await expect(deleteButton(page, nickname)).toHaveCount(0);
  await expect(commentInput(page)).toHaveValue("고쳐 쓴 댓글");
});

test("삭제 응답이 늦게 와도 그사이 등록한 댓글이 남는다", async ({ page }) => {
  const ids = seedDeleteFixture();
  await logIn(page, email, nickname);
  await openFixturePost(page);
  const { processed, release } = await holdResponse(page, `**/api/comments/${ids.a}`);

  await deleteButton(page, nickname).click();
  await confirmButton(page).click();
  await processed;
  // 팝업이 열려 있는 동안에는 등록할 수 없으므로 떠났다가 돌아와 등록한다.
  await page.goBack();
  await expect(listRow(page, postTitle)).toBeVisible();
  await page.goForward();
  await commentInput(page).fill("새 댓글");
  await submitButton(page).click();
  await expect(commentSection(page).getByRole("listitem").last()).toContainText("새 댓글");

  const deleted = page.waitForResponse(`**/api/comments/${ids.a}`);
  release();
  await deleted;
  await waitForQuiet(page);
  await expect(commentHeading(page, 3)).toBeVisible();
  await expect(commentSection(page).getByRole("listitem").last()).toContainText("새 댓글");
  await expect(commentSection(page).getByText("A의 댓글", { exact: true })).toHaveCount(0);
});
