import { expect, type Page, test } from "@playwright/test";

import { expireLock, insertMember, memberPassword, resetDb, seedPosts, viewCount } from "./db";

const email = "minji@example.com";
const nickname = "푸른고래";

test.beforeEach(() => {
  resetDb();
  insertMember(email, nickname);
});

async function submit(page: Page, values: { email: string; password: string }) {
  await page.getByLabel("이메일").fill(values.email);
  await page.getByLabel("비밀번호").fill(values.password);
  await page.getByRole("button", { name: "로그인" }).click();
}

async function expectLoggedIn(page: Page) {
  await expect(page.getByRole("banner")).toContainText(`${nickname} 님`);
}

async function expectLoggedOut(page: Page) {
  await expect(page.getByRole("banner").getByRole("link", { name: "로그인" })).toBeVisible();
}

test("로그인하면 보던 상세 화면으로 돌아간다", async ({ page }) => {
  seedPosts(1); // 1번 글의 조회수는 1
  await page.goto("/posts/1");
  await expect(page.getByRole("article")).toContainText("조회 2");
  await page.getByRole("banner").getByRole("link", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fposts%2F1$/);
  await expect(page).toHaveTitle(/로그인/);

  await submit(page, { email, password: memberPassword });

  await expect(page).toHaveURL(/\/posts\/1$/);
  await expectLoggedIn(page);
  // 돌아온 것은 새 진입이라 조회수가 1만 오른다(plan.md 3절 "상세로 돌아갈 때의 조회수", QC-013).
  // eslint-disable-next-line playwright/no-networkidle -- 두 번째 요청이 "없음"을 보려면 남은 요청이 끝나기를 기다려야 한다. 기다릴 화면 변화가 없다.
  await page.waitForLoadState("networkidle");
  expect(viewCount(1)).toBe(3);
});

test("틀린 비밀번호는 오류 문구가 보이고 로그인되지 않는다", async ({ page }) => {
  await page.goto("/login");
  await submit(page, { email, password: "wrongpass1" });

  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "이메일 또는 비밀번호가 올바르지 않아요. 5회 연속으로 틀리면 10분 동안 로그인할 수 없어요. (남은 횟수 4회)",
  );
  await expect(page).toHaveURL(/\/login$/);
  await expectLoggedOut(page);
});

test("5회 연속 실패하면 올바른 비밀번호로도 로그인되지 않는다", async ({ page }) => {
  await page.clock.install();
  await page.goto("/login");
  for (const left of [4, 3, 2, 1]) {
    await submit(page, { email, password: "wrongpass1" });
    await expect(page.getByRole("main").getByRole("alert")).toContainText(`(남은 횟수 ${left}회)`);
  }
  await submit(page, { email, password: "wrongpass1" });

  const alert = page.getByRole("main").getByRole("alert");
  const button = page.getByRole("button", { name: "로그인" });
  await expect(alert).toContainText("로그인이 잠시 제한되었어요");
  await expect(alert).toContainText(
    /비밀번호를 5회 연속으로 틀려 10분 동안 로그인할 수 없어요\. \d{2}:\d{2} 이후에 다시 시도해 주세요\./,
  );
  // 남은 시간은 1초마다 줄어 값 대신 형식을 본다.
  await expect(page.getByText(/^남은 시간 \d+분 \d+초$/)).toBeVisible();
  await expect(button).toBeDisabled();

  // 잠금은 이메일 단위라 이메일 칸을 바꾸면 버튼이 켜진다. 같은 이메일로 다시 시도하면 서버가 다시 잠금을 알린다.
  await page.getByLabel("이메일").fill(email);
  await expect(button).toBeEnabled();
  await submit(page, { email, password: memberPassword });
  await expect(alert).toContainText("로그인이 잠시 제한되었어요");
  await expect(button).toBeDisabled();
  await expectLoggedOut(page);

  // 화면: 10분이 지나면 안내가 사라지고 버튼이 켜진다(브라우저 시계만 옮긴다).
  await page.clock.fastForward("10:01");
  await expect(alert).toHaveCount(0);
  await expect(button).toBeEnabled();

  // 서버: 잠금 시간이 지나면 로그인된다.
  expireLock(email);
  await submit(page, { email, password: memberPassword });
  await expect(page).toHaveURL(/\/$/);
  await expectLoggedIn(page);
});

test("next 없이 로그인하면 목록으로 간다", async ({ page }) => {
  await page.goto("/login");
  await submit(page, { email, password: memberPassword });
  await expect(page).toHaveURL(/\/$/);
  await expectLoggedIn(page);
});

test("안전하지 않은 next는 목록으로 간다", async ({ page }) => {
  await page.goto("/login?next=//example.com");
  await submit(page, { email, password: memberPassword });
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/$/);
  await expectLoggedIn(page);
});

test("로그인한 상태로 로그인 화면을 열면 목록으로 간다", async ({ page }) => {
  await page.goto("/login");
  await submit(page, { email, password: memberPassword });
  await expect(page).toHaveURL(/\/$/);

  // 렌더링 전에 HTTP로 보내야 한다. 스트리밍 중 redirect()는 클라이언트 이동이 되어 머리글이 빈 채로 남는다.
  const response = await page.goto("/login");
  expect(response?.request().redirectedFrom()?.url()).toMatch(/\/login$/);
  await expect(page).toHaveURL(/\/$/);
  await expectLoggedIn(page);
});

test("로그인 화면에서 회원가입으로 넘어가 가입하면 목록에 도착한다", async ({ page }) => {
  await page.goto("/login?next=%2Fposts%2F1");
  await page.getByRole("main").getByRole("link", { name: "회원가입" }).click();
  await expect(page).toHaveURL(/\/signup$/);

  // 클라이언트 이동 뒤에도 이전 화면(로그인)이 숨은 채 남아 있어, 보이는 main 안에서 칸을 찾는다.
  const main = page.getByRole("main");
  await main.getByLabel("이메일").fill("new@example.com");
  await main.getByLabel("닉네임").fill("새고래");
  await main.getByLabel("비밀번호", { exact: true }).fill("hiking2026");
  await main.getByLabel("비밀번호 확인").fill("hiking2026");
  await main.getByRole("button", { name: "가입하기" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("banner")).toContainText("새고래 님");
});
