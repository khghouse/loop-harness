import { expect, type Page, test } from "@playwright/test";

import { logIn } from "./auth";
import { deletePost, deleteSessions, expireLock, insertMember, memberPassword, resetDb, seedPosts, viewCount } from "./db";
import { waitForQuiet } from "./quiet";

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
  await waitForQuiet(page);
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

test("로그인 화면을 떠났다가 다시 열면 안내와 입력이 없는 기본 화면이다", async ({ page }) => {
  const main = page.getByRole("main");
  const reopen = async () => {
    await page.getByRole("banner").getByRole("link").first().click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await page.getByRole("banner").getByRole("link", { name: "로그인" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2F$/);
  };
  const expectEmpty = async () => {
    await expect(main.getByRole("button", { name: "로그인" })).toBeEnabled();
    await expect(main.getByLabel("이메일")).toHaveValue("");
    await expect(main.getByLabel("비밀번호")).toHaveValue("");
    await expect(main.getByRole("alert")).toHaveCount(0);
    await expect(main.getByText(/^남은 시간/)).toHaveCount(0);
  };
  // 다시 열 때와 같은 주소여야 떠난 화면이 다시 보인다.
  await page.goto("/login?next=%2F");
  await submit(page, { email, password: "wrongpass1" });
  await expect(main.getByRole("alert")).toContainText("(남은 횟수 4회)");
  await reopen();
  await expectEmpty();

  for (const left of [3, 2, 1]) {
    await main.getByLabel("이메일").fill(email);
    await main.getByLabel("비밀번호").fill("wrongpass1");
    await main.getByRole("button", { name: "로그인" }).click();
    await expect(main.getByRole("alert")).toContainText(`(남은 횟수 ${left}회)`);
  }
  await main.getByRole("button", { name: "로그인" }).click();
  await expect(main.getByRole("alert")).toContainText("로그인이 잠시 제한되었어요");
  await reopen();
  await expectEmpty();

  // 다시 제출하면 서버가 다시 잠금을 알린다(plan.md 3절 "로그인 잠금 화면").
  await main.getByLabel("이메일").fill(email);
  await main.getByLabel("비밀번호").fill(memberPassword);
  await main.getByRole("button", { name: "로그인" }).click();
  await expect(main.getByRole("alert")).toContainText("로그인이 잠시 제한되었어요");
});

test("로그인 응답을 기다리다 떠나면 늦게 온 오류 안내가 다시 연 화면에 보이지 않는다", async ({ page }) => {
  const main = page.getByRole("main");
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/sessions", async (route) => {
    await gate;
    await route.continue();
  });
  // 다시 열 때와 같은 주소여야 떠난 화면이 다시 보인다.
  await page.goto("/login?next=%2F");
  await submit(page, { email, password: "wrongpass1" });
  await expect(main.getByRole("button", { name: "로그인" })).toBeDisabled();
  await page.getByRole("banner").getByRole("link").first().click();
  await expect(page).toHaveURL(/:\d+\/$/);
  const failed = page.waitForResponse("**/api/sessions");
  release();
  await failed;
  await page.getByRole("banner").getByRole("link", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2F$/);
  await expect(main.getByRole("button", { name: "로그인" })).toBeEnabled();
  await expect(main.getByLabel("비밀번호")).toHaveValue("");
  await expect(main.getByRole("alert")).toHaveCount(0);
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

const otherEmail = "seojun@example.com";
const otherNickname = "커피한잔";

async function openPost(page: Page, title: string) {
  await page.getByRole("link", { name: title, exact: true }).click();
  await expect(page.getByRole("article").getByRole("heading", { level: 1, name: title })).toBeVisible();
}

// 머리글은 레이아웃이라 링크로 옮길 때 다시 받지 않는다. 화면이 새로 읽은 로그인 상태를 보여야 한다(plan.md 3절 "머리글").
test("목록을 보는 사이 세션이 끝나거나 다른 회원이 로그인하면 화면을 옮길 때 머리글이 바뀐다", async ({ page, context }) => {
  seedPosts(2); // n번 글의 조회수는 n
  insertMember(otherEmail, otherNickname);
  await logIn(page, email, nickname);
  await openPost(page, "게시글 1");
  await page.getByRole("link", { name: "목록으로" }).click();

  deleteSessions(email);
  await page.getByRole("link", { name: "조회순" }).click();
  await expectLoggedOut(page);
  await page.getByRole("link", { name: "글쓰기" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fposts%2Fnew$/);
  await expectLoggedOut(page);

  const other = await context.newPage();
  await logIn(other, otherEmail, otherNickname);
  await page.getByRole("link", { name: "COMMUNITY" }).click();
  await expect(page.getByRole("banner")).toContainText(`${otherNickname} 님`);
  await openPost(page, "게시글 2");
  await expect(page.getByRole("banner")).toContainText(`${otherNickname} 님`);

  // 뒤로 가기로 다시 보인 화면이 예전 상태로 되돌리지 않는다.
  await page.goBack();
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/sort=/);
  await expect(page.getByRole("banner")).toContainText(`${otherNickname} 님`);
  await waitForQuiet(page);
  expect([viewCount(1), viewCount(2)]).toEqual([2, 3]);
});

test("방문자로 보는 사이 다른 창에서 로그인하면 화면을 옮길 때 머리글이 닉네임으로 바뀐다", async ({ page, context }) => {
  seedPosts(2);
  await page.goto("/");
  await expectLoggedOut(page);
  const other = await context.newPage();
  await logIn(other, email, nickname);

  await openPost(page, "게시글 1");
  await expectLoggedIn(page);
  await expect(page.getByRole("textbox", { name: "댓글 입력" })).toBeVisible();

  // 찾을 수 없는 게시글 화면도 같다.
  await page.getByRole("link", { name: "목록으로" }).click();
  await expect(page.getByRole("link", { name: "게시글 2", exact: true })).toBeVisible();
  deleteSessions(email);
  deletePost(2);
  await page.getByRole("link", { name: "게시글 2", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "게시글을 찾을 수 없어요" })).toBeVisible();
  await expectLoggedOut(page);
});
