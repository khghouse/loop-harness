import { expect, type Page, test } from "@playwright/test";

import { productionURL } from "../playwright.config";
import { logIn } from "./auth";
import { deleteSessions, insertMember, memberPassword, postCount, resetDb, seedPosts, viewCount } from "./db";
import { waitForQuiet } from "./quiet";

const email = "minji@example.com";
const nickname = "푸른고래";

const formAlert = "입력하지 않은 항목이 있어요. 표시된 항목을 확인해 주세요.";
const titleMax = "제목은 50자까지 입력할 수 있어요.";
const bodyMax = "내용은 5,000자까지 입력할 수 있어요. 더 이상 입력되지 않아요.";

test.beforeEach(() => {
  resetDb();
});

function titleInput(page: Page) {
  return page.getByLabel("제목", { exact: true });
}

function bodyInput(page: Page) {
  return page.getByLabel("내용", { exact: true });
}

function submitButton(page: Page) {
  return page.getByRole("button", { name: "등록" });
}

// 목록의 글쓰기를 눌러 작성 화면을 연다.
async function clickWrite(page: Page) {
  await page.getByRole("link", { name: "글쓰기" }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);
  await expect(page.getByRole("heading", { level: 1, name: "글 작성" })).toBeVisible();
}

// 로그인한 뒤 도착한 목록에서 작성 화면을 연다.
async function openForm(page: Page) {
  insertMember(email, nickname);
  await logIn(page, email, nickname);
  await clickWrite(page);
}

test("널 문자가 섞인 글을 넣으면 널 문자만 빠지고 등록된다", async ({ page }) => {
  await openForm(page);
  await titleInput(page).fill("둘레길\0 후기");
  await bodyInput(page).fill("첫\0 줄");
  await submitButton(page).click();

  const article = page.getByRole("article");
  await expect(article.getByRole("heading", { level: 1, name: "둘레길 후기" })).toBeVisible();
  await expect(article.getByText("첫 줄")).toBeVisible();
});

test("등록하면 새 글의 상세로 이동하고 목록 맨 위에 보인다", async ({ page }) => {
  seedPosts(3);
  insertMember(email, nickname);
  await logIn(page, email, nickname);

  await page.getByRole("link", { name: "글쓰기" }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);
  await expect(page).toHaveTitle(/글 작성/);

  await titleInput(page).fill("북한산 둘레길 후기");
  await bodyInput(page).fill("첫 줄\n둘째 줄");
  await submitButton(page).click();

  await expect(page).toHaveURL(/\/posts\/4$/);
  const article = page.getByRole("article");
  await expect(article.getByRole("heading", { level: 1, name: "북한산 둘레길 후기" })).toBeVisible();
  await expect(article).toContainText(nickname);
  await expect(article.getByText("첫 줄")).toHaveText(/^첫 줄\n둘째 줄$/, { useInnerText: true });
  await expect(article).toContainText("조회 1");
  // 상세를 한 번만 불러 조회수가 1이다(plan.md 3절 "등록 성공").
  await waitForQuiet(page);
  expect(viewCount(4)).toBe(1);

  // replace 이동이라 뒤로 가면 작성 화면이 아니라 목록이다. 새로고침 없이 돌아간 목록에도 새 글이 맨 위에 있다(QC-003).
  await page.goBack();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole("row").nth(1).getByRole("link")).toHaveText("북한산 둘레길 후기", { timeout: 1000 });
  expect(viewCount(4)).toBe(1);
});

test("등록한 뒤 머리글로 연 목록에 새 글이 바로 보인다", async ({ page }) => {
  insertMember(email, nickname);
  await logIn(page, email, nickname);
  await expect(page.getByText("아직 게시글이 없어요")).toBeVisible();

  await page.getByRole("link", { name: "글쓰기" }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);
  await titleInput(page).fill("첫 글");
  await bodyInput(page).fill("내용");
  await submitButton(page).click();
  await expect(page).toHaveURL(/\/posts\/1$/);
  await expect(page.getByRole("article")).toContainText("조회 1");

  await page.getByRole("link", { name: "COMMUNITY" }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  // 이전 목록이 잠깐 보였다가 바뀌지 않고 바로 새 글이 보인다(QC-003).
  await expect(page.getByRole("row").nth(1).getByRole("link")).toHaveText("첫 글", { timeout: 1000 });
  await waitForQuiet(page);
  expect(viewCount(1)).toBe(1);
});

test("제목이나 내용을 비우면 안내가 보이고 등록되지 않는다", async ({ page }) => {
  await openForm(page);
  const title = titleInput(page);
  const body = bodyInput(page);

  await submitButton(page).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(formAlert);
  await expect(page.getByText("제목을 입력해 주세요.", { exact: true })).toBeVisible();
  await expect(page.getByText("내용을 입력해 주세요.", { exact: true })).toBeVisible();
  await expect(title).toHaveAttribute("aria-invalid", "true");
  await expect(body).toHaveAttribute("aria-invalid", "true");
  await expect(title).toHaveAttribute("aria-describedby", "t-count t-err");
  await expect(body).toHaveAttribute("aria-describedby", "c-count c-err");
  await expect(title).toBeFocused();

  await title.fill("제목");
  await submitButton(page).click();
  await expect(page.getByText("제목을 입력해 주세요.", { exact: true })).toBeHidden();
  await expect(title).not.toHaveAttribute("aria-invalid");
  await expect(title).toHaveAttribute("aria-describedby", "t-count t-max");
  await expect(body).toHaveAttribute("aria-invalid", "true");
  await expect(body).toBeFocused();

  // 공백만 있으면 비어 있는 것이다(CB-D-022).
  await title.fill("   ");
  await body.fill("\n\n");
  await submitButton(page).click();
  await expect(page.getByText("제목을 입력해 주세요.", { exact: true })).toBeVisible();
  await expect(page.getByText("내용을 입력해 주세요.", { exact: true })).toBeVisible();
  await expect(title).toBeFocused();

  await expect(page).toHaveURL(/\/posts\/new$/);
  expect(postCount()).toBe(0);
});

test("제목은 50자, 내용은 5,000자를 넘겨 입력할 수 없다", async ({ page }) => {
  await openForm(page);
  await expect(page.getByText(titleMax)).toBeHidden();
  await expect(page.getByText(bodyMax)).toBeHidden();

  await titleInput(page).fill("가".repeat(51));
  await bodyInput(page).fill("나".repeat(5001));

  await expect(titleInput(page)).toHaveValue("가".repeat(50));
  await expect(bodyInput(page)).toHaveValue("나".repeat(5000));
  await expect(page.getByText("50 / 50", { exact: true })).toBeVisible();
  await expect(page.getByText("5,000 / 5,000", { exact: true })).toBeVisible();
  await expect(page.getByText(titleMax)).toBeVisible();
  await expect(page.getByText(bodyMax)).toBeVisible();

  await submitButton(page).click();
  await expect(page).toHaveURL(/\/posts\/1$/);
  await expect(page.getByRole("article").getByRole("heading", { level: 1 })).toHaveText("가".repeat(50));

  // 이모지 하나는 코드 포인트 하나라 1자로 센다.
  await page.getByRole("link", { name: "목록으로" }).click();
  await clickWrite(page);
  await titleInput(page).fill("🏔".repeat(51));
  await expect(titleInput(page)).toHaveValue("🏔".repeat(50));
  await expect(page.getByText("50 / 50", { exact: true })).toBeVisible();
});

test("입력하면 글자 수가 바로 바뀐다", async ({ page }) => {
  await openForm(page);
  await expect(page.getByText("0 / 50", { exact: true })).toBeVisible();
  await expect(page.getByText("0 / 5,000", { exact: true })).toBeVisible();

  for (const [i, ch] of ["가", "b", "🏔"].entries()) {
    await bodyInput(page).pressSequentially(ch);
    await expect(page.getByText(`${i + 1} / 5,000`, { exact: true })).toBeVisible();
  }
  await bodyInput(page).press("Backspace");
  await expect(page.getByText("2 / 5,000", { exact: true })).toBeVisible();

  for (const [i, ch] of ["a", "나"].entries()) {
    await titleInput(page).pressSequentially(ch);
    await expect(page.getByText(`${i + 1} / 50`, { exact: true })).toBeVisible();
  }
  await titleInput(page).press("Backspace");
  await expect(page.getByText("1 / 50", { exact: true })).toBeVisible();

  await expect(page.getByText(titleMax)).toBeHidden();
  await expect(page.getByText(bodyMax)).toBeHidden();
});

test("취소하면 작성 중인 내용은 저장되지 않는다", async ({ page }) => {
  seedPosts(1);
  insertMember(email, nickname);
  await logIn(page, email, nickname);
  await page.getByRole("link", { name: "글쓰기" }).click();
  await titleInput(page).fill("쓰다 만 글");
  await bodyInput(page).fill("쓰다 만 내용");

  await page.getByRole("link", { name: "취소" }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  expect(postCount()).toBe(1);

  await page.getByRole("link", { name: "글쓰기" }).click();
  await expect(titleInput(page)).toHaveValue("");
  await expect(bodyInput(page)).toHaveValue("");
});

test("방문자가 글쓰기를 누르면 로그인 화면으로 간다", async ({ page, context }) => {
  const loginURL = /\/login\?next=%2Fposts%2Fnew$/;

  // 게시글이 없는 목록
  await page.goto("/");
  await page.getByRole("link", { name: "글쓰기" }).click();
  await expect(page).toHaveURL(loginURL);

  await page.goto("/posts/new");
  await expect(page).toHaveURL(loginURL);

  // 없는 페이지
  seedPosts(1);
  await page.goto("/?page=99");
  await expect(page.getByRole("link", { name: "글쓰기" })).toBeVisible();

  // 없는 세션의 쿠키. http의 localhost에 Secure 쿠키를 넣으려면 url 대신 domain과 path로 넣는다.
  await context.addCookies([
    { name: "__Host-session", value: "unknown-session-id", domain: "localhost", path: "/", secure: true, httpOnly: true },
  ]);
  const request = page.waitForRequest((r) => r.url().endsWith("/posts/new"));
  await page.goto("/posts/new");
  expect(await (await request).headerValue("cookie")).toContain("__Host-session=unknown-session-id");
  await expect(page).toHaveURL(loginURL);
});

test("글쓰기에서 로그인하면 글 작성 화면으로 돌아온다", async ({ page }) => {
  insertMember(email, nickname);
  await page.goto("/");
  await page.getByRole("link", { name: "글쓰기" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fposts%2Fnew$/);

  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(memberPassword);
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page).toHaveURL(/\/posts\/new$/);
  await expect(page.getByRole("banner")).toContainText(`${nickname} 님`);
  await expect(titleInput(page)).toHaveValue("");
  await expect(bodyInput(page)).toHaveValue("");
});

test("작성 중 세션이 끝나면 등록할 때 로그인 화면으로 간다", async ({ page }) => {
  await openForm(page);
  await titleInput(page).fill("제목");
  await bodyInput(page).fill("내용");
  deleteSessions(email);

  await submitButton(page).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fposts%2Fnew$/);
  expect(postCount()).toBe(0);
});

// 개발 서버는 프리페치를 하지 않아 프로덕션 서버에서 확인한다. 쿠키는 포트를 가리지 않아 로그인은 개발 서버에서 한다.
test("목록을 보는 사이 세션이 끝나면 글쓰기를 누를 때 로그인 화면으로 간다", async ({ page }) => {
  insertMember(email, nickname);
  await logIn(page, email, nickname);

  await page.goto(productionURL);
  await waitForQuiet(page);
  // 작성 화면을 한 번 열어 브라우저에 남은 화면도 쓰지 않아야 한다.
  await clickWrite(page);
  await page.getByRole("link", { name: "취소" }).click();
  await expect(page).toHaveURL(`${productionURL}/`);
  await waitForQuiet(page);
  deleteSessions(email);

  await page.getByRole("link", { name: "글쓰기" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fposts%2Fnew$/);
});

test("등록을 누르면 응답 전까지 등록 버튼이 꺼진다", async ({ page }) => {
  await openForm(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/posts", async (route) => {
    await held;
    await route.continue();
  });

  await titleInput(page).fill("제목");
  await bodyInput(page).fill("내용");
  await submitButton(page).click();
  await expect(submitButton(page)).toBeDisabled();
  release();
  await expect(page).toHaveURL(/\/posts\/1$/);
  expect(postCount()).toBe(1);
});
