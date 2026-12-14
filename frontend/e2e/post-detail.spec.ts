import { expect, test } from "@playwright/test";

import { resetDb, seedPosts, sql, viewCount } from "./db";

test.beforeEach(() => {
  resetDb();
});

test("상세에 들어가면 항목이 보이고 조회수가 1 오른다", async ({ page }) => {
  seedPosts(1);
  sql("UPDATE posts SET view_count = 10, body = E'본문 첫 줄\\n본문 둘째 줄' WHERE id = 1;");

  await page.goto("/");
  // 목록을 연 것만으로는 조회수가 오르지 않는다(프리페치 없음).
  await expect(page.getByRole("link", { name: "게시글 1" })).toBeVisible();
  expect(viewCount(1)).toBe(10);

  await page.getByRole("link", { name: "게시글 1" }).click();

  await expect(page).toHaveURL(/\/posts\/1$/);
  const article = page.getByRole("article");
  await expect(article.getByRole("heading", { level: 1, name: "게시글 1" })).toBeVisible();
  await expect(article).toContainText("작성자1");
  // 1번째 글: 2026-11-01 01:00 UTC = 한국 2026.11.01 10:00
  await expect(article.getByText("2026.11.01 10:00", { exact: true })).toBeVisible();
  await expect(article).toContainText("조회 11");
  // 본문의 줄바꿈을 유지한다.
  await expect(article.getByText("본문 첫 줄")).toHaveText(/^본문 첫 줄\n본문 둘째 줄$/, { useInnerText: true });
  await expect(page.getByRole("link", { name: "목록으로" })).toHaveAttribute("href", "/");
  expect(viewCount(1)).toBe(11);
});

test("수정된 게시글에 수정됨이 보인다", async ({ page }) => {
  seedPosts(2);
  sql("UPDATE posts SET updated_at = timestamptz '2026-11-02 15:30:00+00' WHERE id = 1;");

  await page.goto("/posts/1");
  const article = page.getByRole("article");
  await expect(article.getByText("수정됨", { exact: true })).toBeVisible();
  // 2026-11-02 15:30 UTC = 한국 2026.11.03 00:30
  await expect(article.getByText("2026.11.03 00:30", { exact: true })).toBeVisible();

  await page.goto("/posts/2");
  await expect(page.getByRole("article").getByRole("heading", { name: "게시글 2" })).toBeVisible();
  await expect(page.getByText("수정됨", { exact: true })).toHaveCount(0);
});

test("삭제된 게시글은 열 수 없다", async ({ page }) => {
  seedPosts(1);
  sql("UPDATE posts SET deleted_at = now() WHERE id = 1;");

  for (const path of ["/posts/1", "/posts/999", "/posts/abc", "/posts/99999999999999999999"]) {
    await page.goto(path);
    const status = page.getByRole("status");
    await expect(status.getByRole("heading", { name: "게시글을 찾을 수 없어요" })).toBeVisible();
    await expect(status).toContainText("삭제되었거나 주소가 올바르지 않은 게시글이에요.");
    await expect(status.getByRole("link", { name: "목록으로" })).toHaveAttribute("href", "/");
  }
  // 삭제된 게시글의 조회수는 넣은 값(seedPosts: 1) 그대로다.
  expect(viewCount(1)).toBe(1);
});
