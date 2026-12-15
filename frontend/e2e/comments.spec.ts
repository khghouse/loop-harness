import { expect, type Page, test } from "@playwright/test";

import { logIn } from "./auth";
import { commentCount, deleteSessions, insertComment, insertMember, memberPassword, resetDb, seedPosts, viewCount } from "./db";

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
  // eslint-disable-next-line playwright/no-networkidle -- 두 번째 상세 요청이 "없음"을 보려면 남은 요청이 끝나기를 기다려야 한다.
  await page.waitForLoadState("networkidle");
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
  // eslint-disable-next-line playwright/no-networkidle -- 상세 요청이 "없음"을 보려면 남은 요청이 끝나기를 기다려야 한다.
  await page.waitForLoadState("networkidle");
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
  // eslint-disable-next-line playwright/no-networkidle -- 상세 요청이 "없음"을 보려면 남은 요청이 끝나기를 기다려야 한다.
  await page.waitForLoadState("networkidle");
  expect(viewCount(1)).toBe(2);

  // 머리글로 새로 연 목록은 서버 값이다.
  await page.getByRole("banner").getByRole("link").first().click();
  await expect(listRow(page, "게시글 1")).toContainText("[2]");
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
});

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
