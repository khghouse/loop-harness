import { expect, type Page, test } from "@playwright/test";

import { addComments, resetDb, seedPosts } from "./db";

test.beforeEach(() => {
  resetDb();
});

const pager = (page: Page) => page.getByRole("navigation", { name: "페이지 이동" });
// 머리글 행(columnheader)을 뺀 데이터 행.
const dataRows = (page: Page) =>
  page.getByRole("table", { name: "게시글 목록" }).getByRole("row").filter({ has: page.getByRole("cell") });

test("첫 화면에 최신 게시글 20개가 보인다", async ({ page }) => {
  seedPosts(45);
  addComments(45, 2);
  addComments(45, 1, true);

  await page.goto("/");

  await expect(dataRows(page)).toHaveCount(20);
  // 45번째 글: 2026-11-02 21:00 UTC = 한국 11.03
  const first = dataRows(page).first().getByRole("cell");
  await expect(first.nth(0)).toHaveText("45");
  await expect(first.nth(1).getByRole("link", { name: "게시글 45" })).toHaveAttribute("href", "/posts/45");
  await expect(first.nth(1)).toContainText("[2]");
  await expect(first.nth(2)).toHaveText("작성자1");
  await expect(first.nth(3)).toHaveText("11.03");
  await expect(first.nth(4)).toHaveText("45");
  // 댓글 없는 행은 [n]이 없다.
  await expect(dataRows(page).nth(1).getByRole("cell").nth(1)).toHaveText("게시글 44");
  await expect(dataRows(page).last().getByRole("cell").first()).toHaveText("26");
});

test("3페이지를 고르면 41~45번째 게시글이 보인다", async ({ page }) => {
  seedPosts(45);

  await page.goto("/");
  await pager(page).getByRole("link", { name: "3페이지", exact: true }).click();

  await expect(page).toHaveURL(/\/\?page=3$/);
  await expect(dataRows(page)).toHaveCount(5);
  const numbers = await Promise.all((await dataRows(page).all()).map((row) => row.getByRole("cell").first().textContent()));
  expect(numbers).toEqual(["5", "4", "3", "2", "1"]);
  await expect(pager(page).getByRole("link", { name: "3페이지, 현재 페이지" })).toHaveAttribute("aria-current", "page");
});

test("페이지 번호가 5개 단위로 보이고 다음 묶음으로 이동한다", async ({ page }) => {
  seedPosts(120);

  await page.goto("/");
  for (const n of [1, 2, 3, 4, 5]) {
    await expect(pager(page).getByRole("link", { name: new RegExp(`^${n}페이지`) })).toBeVisible();
  }
  await expect(pager(page).getByRole("link", { name: "6페이지", exact: true })).toHaveCount(0);
  await expect(pager(page).getByRole("button", { name: "이전 5페이지" })).toBeDisabled();
  await expect(pager(page).getByRole("link", { name: "다음 5페이지" })).toBeVisible();

  await pager(page).getByRole("link", { name: "다음 5페이지" }).click();

  await expect(page).toHaveURL(/\/\?page=6$/);
  await expect(pager(page).getByRole("link", { name: "6페이지, 현재 페이지" })).toBeVisible();
  await expect(pager(page).getByRole("link", { name: /페이지/ }).filter({ hasText: /^\d+$/ })).toHaveCount(1);
  await expect(pager(page).getByRole("button", { name: "다음 5페이지" })).toBeDisabled();
  await expect(pager(page).getByRole("link", { name: "이전 5페이지" })).toBeVisible();
});

test("page가 안전한 양의 정수가 아니면 1페이지를 보인다", async ({ page }) => {
  seedPosts(45);

  for (const value of ["abc", "2.5", "99999999999", "0", "-1"]) {
    await page.goto(`/?page=${value}`);
    await expect(dataRows(page).first().getByRole("cell").first()).toHaveText("45");
    await expect(pager(page).getByRole("link", { name: "1페이지, 현재 페이지" })).toBeVisible();
  }
});

test("마지막 페이지를 넘으면 안내와 첫 페이지 링크가 보인다", async ({ page }) => {
  seedPosts(45);

  await page.goto("/?page=10");

  const status = page.getByRole("status");
  await expect(status).toContainText("10페이지에는 게시글이 없어요");
  await expect(status).toContainText("게시글은 3페이지까지 있어요. 첫 페이지부터 다시 둘러보세요.");
  await expect(status.getByRole("link", { name: "첫 페이지로" })).toHaveAttribute("href", "/");
  for (const n of [1, 2, 3]) {
    await expect(pager(page).getByRole("link", { name: `${n}페이지`, exact: true })).toBeVisible();
  }
  await expect(pager(page).getByRole("link", { name: /현재 페이지/ })).toHaveCount(0);
  await expect(pager(page).getByRole("button", { name: "이전 5페이지" })).toBeDisabled();
  await expect(pager(page).getByRole("button", { name: "다음 5페이지" })).toBeDisabled();
});

test("게시글이 없으면 빈 화면 안내가 보인다", async ({ page }) => {
  await page.goto("/");

  const status = page.getByRole("status");
  await expect(status).toContainText("아직 게시글이 없어요");
  await expect(status).toContainText("첫 번째 글의 주인공이 되어 보세요. 글은 로그인한 회원만 쓸 수 있어요.");
  await expect(pager(page)).toHaveCount(0);
  await expect(page.getByText("로그인하고 첫 글 쓰기")).toHaveCount(0);
});

test("표 머리글 정렬이 시안과 같다", async ({ page }) => {
  // 시안(Main, ListNoPosts, ListOutOfRange): 번호, 작성일 가운데, 조회 오른쪽, 제목, 작성자 왼쪽
  const want = { 번호: "center", 제목: "left", 작성자: "left", 작성일: "center", 조회: "right" };
  const check = async () => {
    for (const [name, align] of Object.entries(want)) {
      await expect(page.getByRole("columnheader", { name, exact: true })).toHaveCSS("text-align", align);
    }
  };

  await page.goto("/");
  await check();

  seedPosts(45);
  await page.goto("/");
  await check();
  await page.goto("/?page=10");
  await check();
});
