import { expect, type Page, test } from "@playwright/test";

import { insertMember, resetDb, sql } from "./db";

test.beforeEach(() => {
  resetDb();
});

type SignUpValues = { email: string; nickname: string; password: string; passwordConfirm: string };

const valid: SignUpValues = {
  email: "minji@example.com",
  nickname: "푸른고래",
  password: "hiking2026",
  passwordConfirm: "hiking2026",
};

function fields(page: Page) {
  return {
    email: page.getByLabel("이메일"),
    nickname: page.getByLabel("닉네임"),
    password: page.getByLabel("비밀번호", { exact: true }),
    passwordConfirm: page.getByLabel("비밀번호 확인"),
  };
}

async function fillAndSubmit(page: Page, values: SignUpValues) {
  const f = fields(page);
  await f.email.fill(values.email);
  await f.nickname.fill(values.nickname);
  await f.password.fill(values.password);
  await f.passwordConfirm.fill(values.passwordConfirm);
  await page.getByRole("button", { name: "가입하기" }).click();
}

function memberCount(): number {
  return Number(sql("SELECT count(*) FROM members;").trim());
}

async function expectLoggedOut(page: Page) {
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "로그인" })).toBeVisible();
  await expect(header.getByRole("link", { name: "회원가입" })).toBeVisible();
}

test("가입하면 로그인 상태로 목록에 도착한다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "회원가입" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page).toHaveTitle(/회원가입/);

  await fillAndSubmit(page, valid);

  await expect(page).toHaveURL(/\/$/);
  const header = page.getByRole("banner");
  await expect(header).toContainText("푸른고래 님");
  await expect(header.getByRole("link", { name: "로그인" })).toHaveCount(0);
  await expect(header.getByRole("link", { name: "회원가입" })).toHaveCount(0);
});

test("널 문자가 섞인 이메일과 닉네임을 넣으면 널 문자만 빠지고 가입된다", async ({ page }) => {
  await page.goto("/signup");
  await fillAndSubmit(page, { ...valid, email: "min\0ji@example.com", nickname: "푸른\0고래" });

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("banner")).toContainText("푸른고래 님");
});

test("중복된 이메일과 닉네임은 입력창 아래에 안내한다", async ({ page }) => {
  insertMember("minji@example.com", "푸른고래");

  await page.goto("/signup");
  await fillAndSubmit(page, { ...valid, email: "MINJI@example.com" });

  const f = fields(page);
  await expect(f.email).toHaveAccessibleDescription("이미 가입된 이메일이에요. 가입한 적이 있다면 로그인해 주세요.");
  await expect(f.email).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("link", { name: "로그인하러 가기" })).toHaveAttribute("href", "/login");
  await expect(f.nickname).toHaveAccessibleDescription("이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요.");
  await expect(f.nickname).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/signup$/);
  await expectLoggedOut(page);
  expect(memberCount()).toBe(1);
});

test("규칙에 맞지 않는 값은 가입되지 않는다", async ({ page }) => {
  const cases: { name: keyof SignUpValues; values: SignUpValues; message: string }[] = [
    {
      name: "passwordConfirm",
      values: { ...valid, passwordConfirm: "hiking2027" },
      message: "비밀번호가 일치하지 않아요. 다시 확인해 주세요.",
    },
    { name: "nickname", values: { ...valid, nickname: "별" }, message: "닉네임은 2~12자로 입력해 주세요." },
    {
      name: "nickname",
      values: { ...valid, nickname: "가나다라마바사아자차카타파" },
      message: "닉네임은 2~12자로 입력해 주세요.",
    },
    {
      name: "password",
      values: { ...valid, password: "abcdefg", passwordConfirm: "abcdefg" },
      message: "영문과 숫자를 모두 넣어 8자 이상으로 만들어 주세요.",
    },
    {
      name: "password",
      values: { ...valid, password: "abcdefgh", passwordConfirm: "abcdefgh" },
      message: "영문과 숫자를 모두 넣어 8자 이상으로 만들어 주세요.",
    },
    {
      name: "email",
      values: { ...valid, email: "minji.park@example" },
      message: "올바른 이메일 형식이 아니에요. 예: name@example.com",
    },
  ];

  for (const c of cases) {
    await page.goto("/signup");
    await fillAndSubmit(page, c.values);
    const input = fields(page)[c.name];
    await expect(input).toHaveAccessibleDescription(c.message);
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/signup$/);
    await expectLoggedOut(page);
  }
  expect(memberCount()).toBe(0);

  // 네 칸을 한꺼번에 틀리면 네 문구가 함께 보인다.
  await page.goto("/signup");
  await fillAndSubmit(page, {
    email: "minji.park@example",
    nickname: "별",
    password: "abcdefgh",
    passwordConfirm: "abcdefg1",
  });
  const f = fields(page);
  await expect(f.email).toHaveAccessibleDescription("올바른 이메일 형식이 아니에요. 예: name@example.com");
  await expect(f.nickname).toHaveAccessibleDescription("닉네임은 2~12자로 입력해 주세요.");
  await expect(f.password).toHaveAccessibleDescription("영문과 숫자를 모두 넣어 8자 이상으로 만들어 주세요.");
  await expect(f.passwordConfirm).toHaveAccessibleDescription("비밀번호가 일치하지 않아요. 다시 확인해 주세요.");
  expect(memberCount()).toBe(0);
});

test("오류가 없는 닉네임과 비밀번호 칸에는 안내 문구가 보인다", async ({ page }) => {
  await page.goto("/signup");
  const f = fields(page);
  await expect(f.nickname).toHaveAccessibleDescription("2~12자로 입력해 주세요.");
  await expect(f.password).toHaveAccessibleDescription("영문과 숫자를 섞어 8자 이상 입력해 주세요.");
  await expect(f.email).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("link", { name: "로그인", exact: true }).last()).toHaveAttribute("href", "/login");
});

test("가입 화면을 떠났다가 다시 열면 오류와 입력이 없는 기본 화면이다", async ({ page }) => {
  await page.goto("/signup");
  await fillAndSubmit(page, { ...valid, passwordConfirm: "hiking2027" });
  const main = page.getByRole("main");
  await expect(main.getByText("비밀번호가 일치하지 않아요. 다시 확인해 주세요.")).toBeVisible();

  await page.getByRole("banner").getByRole("link").first().click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await page.getByRole("banner").getByRole("link", { name: "회원가입" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(main.getByRole("button", { name: "가입하기" })).toBeEnabled();
  for (const label of ["이메일", "닉네임", "비밀번호", "비밀번호 확인"]) {
    await expect(main.getByLabel(label, { exact: true })).toHaveValue("");
  }
  await expect(main.getByText("비밀번호가 일치하지 않아요. 다시 확인해 주세요.")).toHaveCount(0);
});

test("로그인한 상태로 가입 화면을 열면 목록으로 간다", async ({ page }) => {
  await page.goto("/signup");
  await fillAndSubmit(page, valid);
  await expect(page).toHaveURL(/\/$/);

  // 렌더링 전에 HTTP로 보내야 한다. 스트리밍 중 redirect()는 클라이언트 이동이 되어 머리글이 빈 채로 남는다.
  const response = await page.goto("/signup");
  expect(response?.request().redirectedFrom()?.url()).toMatch(/\/signup$/);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("banner")).toContainText("푸른고래 님");
});
