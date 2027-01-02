import { expect, type Page, test } from "@playwright/test";

import { baseTime, resetDb, sql } from "./db";

test.beforeEach(() => {
  resetDb();
});

// 회원 셋과 quickstart.md "준비"와 같은 성격의 글. ID는 넣은 순서이고, 뒤에 넣은 글이 최신이다.
// 1~3번 글은 푸른고래, 4번은 고래사냥, 5, 6번은 산바람. 6번은 삭제됨.
function seedSearchPosts() {
  sql(`
    INSERT INTO members (email, nickname, password_hash) VALUES
      ('whale@example.com', '푸른고래', 'x'), ('hunt@example.com', '고래사냥', 'x'), ('wind@example.com', '산바람', 'x');
    INSERT INTO posts (author_id, title, body, created_at, deleted_at) VALUES
      (1, '주말 모임 공지', '토요일 9시', timestamptz '${baseTime}' + interval '1 hour', NULL),
      (1, 'Hiking 모임 후기', '즐거웠어요', timestamptz '${baseTime}' + interval '2 hour', NULL),
      (1, '북한산 일정', '다음 모임은 일요일', timestamptz '${baseTime}' + interval '3 hour', NULL),
      (2, '장비 추천', '배낭', timestamptz '${baseTime}' + interval '4 hour', NULL),
      (3, '등산화 끈', '끈 묶는 법', timestamptz '${baseTime}' + interval '5 hour', NULL),
      (3, '삭제된 모임 글', '본문', timestamptz '${baseTime}' + interval '6 hour', now());
  `);
}

const searchForm = (page: Page) => page.getByRole("search", { name: "게시글 검색" });
const fieldSelect = (page: Page) => searchForm(page).getByLabel("검색 조건");
const queryInput = (page: Page) => searchForm(page).getByLabel("검색어");
const pager = (page: Page) => page.getByRole("navigation", { name: "페이지 이동" });
// 머리글 행(columnheader)을 뺀 데이터 행.
const dataRows = (page: Page) =>
  page.getByRole("table", { name: "게시글 목록" }).getByRole("row").filter({ has: page.getByRole("cell") });

// search는 검색창에서 조건을 고르고 검색어를 넣어 "검색"을 누른다(harness ADR-0026).
async function search(page: Page, field: "제목+내용" | "제목" | "작성자", q: string) {
  await fieldSelect(page).selectOption({ label: field });
  await queryInput(page).fill(q);
  await searchForm(page).getByRole("button", { name: "검색", exact: true }).click();
}

async function titles(page: Page): Promise<string[]> {
  return Promise.all(
    (await dataRows(page).all()).map(async (row) => (await row.getByRole("link").first().textContent()) ?? ""),
  );
}

function searchURL(field: string, q: string, page?: number) {
  const params = new URLSearchParams({ field, q });
  if (page !== undefined) {
    params.set("page", String(page));
  }
  return `/?${params}`;
}

async function expectURL(page: Page, path: string) {
  await expect.poll(() => {
    const url = new URL(page.url());
    return url.pathname + url.search;
  }).toBe(path);
}

async function expectForm(page: Page, field: "all" | "title" | "author", q: string) {
  await expect(fieldSelect(page)).toHaveValue(field);
  await expect(queryInput(page)).toHaveValue(q);
}

test("제목으로 검색하면 제목에 검색어가 든 글만 보인다", async ({ page }) => {
  seedSearchPosts();

  await page.goto("/");
  await search(page, "제목", "모임");

  await expectURL(page, searchURL("title", "모임"));
  await expect(dataRows(page)).toHaveCount(2);
  expect(await titles(page)).toEqual(["Hiking 모임 후기", "주말 모임 공지"]);
  await expectForm(page, "title", "모임");
});

test("제목+내용으로 검색하면 내용에만 든 글도 보인다", async ({ page }) => {
  seedSearchPosts();

  await page.goto("/");
  await search(page, "제목", "모임");
  await expect(dataRows(page)).toHaveCount(2);
  await search(page, "제목+내용", "모임");

  await expectURL(page, searchURL("all", "모임"));
  await expect(dataRows(page)).toHaveCount(3);
  expect(await titles(page)).toEqual(["북한산 일정", "Hiking 모임 후기", "주말 모임 공지"]);
  await expectForm(page, "all", "모임");
});

test("작성자로 검색하면 그 작성자의 글이 보인다", async ({ page }) => {
  seedSearchPosts();

  await page.goto("/");
  await search(page, "작성자", "푸른고래");

  await expectURL(page, searchURL("author", "푸른고래"));
  await expect(dataRows(page)).toHaveCount(3);
  expect(await titles(page)).toEqual(["북한산 일정", "Hiking 모임 후기", "주말 모임 공지"]);

  await search(page, "작성자", "고래");
  await expectURL(page, searchURL("author", "고래"));
  await expect(dataRows(page)).toHaveCount(4);
  expect(await titles(page)).toEqual(["장비 추천", "북한산 일정", "Hiking 모임 후기", "주말 모임 공지"]);
});

test("검색어를 비우고 검색하면 전체 목록이 보인다", async ({ page }) => {
  seedSearchPosts();

  await page.goto("/");
  await search(page, "제목", "모임");
  await expect(dataRows(page)).toHaveCount(2);

  await queryInput(page).fill("");
  await searchForm(page).getByRole("button", { name: "검색", exact: true }).click();
  await expectURL(page, searchURL("title", ""));
  await expect(dataRows(page)).toHaveCount(5);
  await expectForm(page, "title", "");

  await queryInput(page).fill(" ");
  await searchForm(page).getByRole("button", { name: "검색", exact: true }).click();
  await expectURL(page, searchURL("title", " "));
  await expect(dataRows(page)).toHaveCount(5);
  await expect(fieldSelect(page)).toHaveValue("title");
});

// 널 문자는 DB의 text에 담을 수 없어 맞는 글이 없다.
test("널 문자가 섞인 검색어는 검색 결과 없음이다", async ({ page }) => {
  seedSearchPosts();
  await page.goto("/");
  await search(page, "제목", "모임\0");

  await expect(page.getByRole("status")).toContainText("검색 결과가 없어요");
  await expect(searchForm(page)).toBeVisible();
});

test("검색 결과가 없으면 안내가 보인다", async ({ page }) => {
  seedSearchPosts();
  const hint = "검색어를 바꾸거나 검색 조건을 ‘제목+내용’으로 넓혀 보세요.";

  await page.goto("/");
  await search(page, "제목", "없는말");

  const status = page.getByRole("status");
  await expect(status).toContainText("‘없는말’ 검색 결과가 없어요");
  await expect(status).toContainText(hint);
  await expect(page.getByRole("table", { name: "게시글 목록 (검색 결과 없음)" })).toBeVisible();
  await expect(pager(page)).toHaveCount(0);

  await search(page, "작성자", "없는말");
  await expectURL(page, searchURL("author", "없는말"));
  await expect(status).toContainText("‘없는말’ 검색 결과가 없어요");
  await expect(status).toContainText(hint);

  await search(page, "제목+내용", "없는말");
  await expectURL(page, searchURL("all", "없는말"));
  await expect(status).toContainText("‘없는말’ 검색 결과가 없어요");
  await expect(status).not.toContainText(hint);
  await expect(pager(page)).toHaveCount(0);

  await status.getByRole("link", { name: "전체 목록 보기" }).click();
  await expectURL(page, "/");
  await expect(dataRows(page)).toHaveCount(5);
  await expectForm(page, "all", "");
});

test("검색 결과의 페이지를 옮겨도 검색이 이어진다", async ({ page }) => {
  // 맞는 글 105개(6페이지)와 맞지 않는 글 3개.
  sql(`
    INSERT INTO members (email, nickname, password_hash) VALUES ('writer@example.com', '작성자1', 'x');
    INSERT INTO posts (author_id, title, body, created_at)
      SELECT 1, '모임 글 ' || n, '본문', timestamptz '${baseTime}' + n * interval '1 hour'
      FROM generate_series(1, 105) n;
    INSERT INTO posts (author_id, title, body, created_at)
      SELECT 1, '기타 글 ' || n, '본문', timestamptz '${baseTime}' + (200 + n) * interval '1 hour'
      FROM generate_series(1, 3) n;
  `);

  await page.goto("/");
  await search(page, "제목", "모임");
  // 검색 전 목록도 20행이라 행 수로는 이동을 기다릴 수 없다. 주소를 먼저 기다린다.
  await expectURL(page, searchURL("title", "모임"));
  await expect(dataRows(page)).toHaveCount(20);
  await expect(dataRows(page).first().getByRole("link").first()).toHaveText("모임 글 105");

  await pager(page).getByRole("link", { name: "2페이지", exact: true }).click();
  await expectURL(page, searchURL("title", "모임", 2));
  await expect(dataRows(page)).toHaveCount(20);
  // 1페이지도 20행이라 첫 행을 다시 시도하는 단언으로 본다.
  await expect(dataRows(page).first().getByRole("link").first()).toHaveText("모임 글 85");
  await expectForm(page, "title", "모임");

  await pager(page).getByRole("link", { name: "다음 5페이지" }).click();
  await expectURL(page, searchURL("title", "모임", 6));
  await expect(dataRows(page)).toHaveCount(5);
  await expectForm(page, "title", "모임");

  await pager(page).getByRole("link", { name: "이전 5페이지" }).click();
  await expectURL(page, searchURL("title", "모임", 1));
  await expect(dataRows(page)).toHaveCount(20);
  await expectForm(page, "title", "모임");
});

test("뒤로 가기를 하면 검색창이 그 주소의 검색 상태를 보인다", async ({ page }) => {
  seedSearchPosts();

  await page.goto("/");
  await search(page, "제목", "모임");
  await expect(dataRows(page)).toHaveCount(2);
  await dataRows(page).getByRole("link", { name: "주말 모임 공지" }).click();
  await expect(page.getByRole("heading", { name: "주말 모임 공지" })).toBeVisible();

  await page.goBack();
  await expectURL(page, searchURL("title", "모임"));
  await expect(dataRows(page)).toHaveCount(2);
  await expectForm(page, "title", "모임");

  // 검색하지 않고 입력만 바꾼 채 떠났다가 돌아와도 주소의 값을 보인다.
  await fieldSelect(page).selectOption({ label: "작성자" });
  await queryInput(page).fill("입력만");
  await dataRows(page).getByRole("link", { name: "Hiking 모임 후기" }).click();
  await expect(page.getByRole("heading", { name: "Hiking 모임 후기" })).toBeVisible();
  await page.goBack();
  await expectURL(page, searchURL("title", "모임"));
  await expectForm(page, "title", "모임");

  await search(page, "작성자", "고래");
  await expect(dataRows(page)).toHaveCount(4);
  await page.goBack();
  await expectURL(page, searchURL("title", "모임"));
  await expect(dataRows(page)).toHaveCount(2);
  await expectForm(page, "title", "모임");
});

test("검색어가 여러 번 오면 검색하지 않는다", async ({ page }) => {
  seedSearchPosts();

  // 준비 단계: 검색창으로는 만들 수 없는 주소다.
  await page.goto("/?field=title&q=모임&q=후기");

  await expect(dataRows(page)).toHaveCount(5);
  await expectForm(page, "title", "");
});

test("머리글로 목록을 열면 검색창이 빈다", async ({ page }) => {
  seedSearchPosts();

  await page.goto("/");
  await search(page, "작성자", "고래");
  await expect(dataRows(page)).toHaveCount(4);

  await page.getByRole("link", { name: "COMMUNITY" }).click();
  await expectURL(page, "/");
  await expect(dataRows(page)).toHaveCount(5);
  await expectForm(page, "all", "");
});
