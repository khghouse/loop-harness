import { expect, type Page, test } from "@playwright/test";

import { logIn } from "./auth";
import { addComments, baseTime, insertMember, memberPassword, resetDb, sql } from "./db";

const email = "whale@example.com";
const nickname = "푸른고래";

test.beforeEach(() => {
  resetDb();
});

// quickstart.md "준비"의 글 다섯. ID는 넣은 순서이고 뒤에 넣은 글이 최신이다.
// 조회수 50, 10, 30, 30, 0. 삭제되지 않은 댓글 1, 3, 0, 2, 0개이고 3번 글에는 삭제된 댓글만 5개 있다.
// 조회수와 댓글이 가장 많은 삭제된 글(6번)도 넣는다. 회원 1은 memberPassword로 로그인할 수 있다.
function seedSortPosts() {
  insertMember(email, nickname);
  sql(`
    INSERT INTO posts (author_id, title, body, view_count, created_at, deleted_at) VALUES
      (1, '모임 공지', '본문', 50, timestamptz '${baseTime}' + interval '1 day', NULL),
      (1, '장비 추천', '본문', 10, timestamptz '${baseTime}' + interval '2 day', NULL),
      (1, '모임 후기', '본문', 30, timestamptz '${baseTime}' + interval '3 day', NULL),
      (1, '일정 안내', '본문', 30, timestamptz '${baseTime}' + interval '4 day', NULL),
      (1, '새 글', '본문', 0, timestamptz '${baseTime}' + interval '5 day', NULL),
      (1, '삭제된 글', '본문', 999, timestamptz '${baseTime}' + interval '6 day', now());
  `);
  addComments(1, 1);
  addComments(2, 3);
  addComments(3, 5, true);
  addComments(4, 2);
  addComments(6, 9);
}

const latest = ["새 글", "일정 안내", "모임 후기", "장비 추천", "모임 공지"];
const byViews = ["모임 공지", "일정 안내", "모임 후기", "장비 추천", "새 글"];
const byComments = ["장비 추천", "일정 안내", "모임 공지", "새 글", "모임 후기"];

// "추가 글 n"(n = 1~25)을 다섯 글보다 오래된 시각에 넣는다. 오래된 글일수록 댓글이 많다(26 - n개).
function seedExtraPosts() {
  sql(`
    INSERT INTO posts (author_id, title, body, created_at)
      SELECT 1, '추가 글 ' || n, '본문', timestamptz '${baseTime}' - interval '1 day' + n * interval '1 hour'
      FROM generate_series(1, 25) n;
    INSERT INTO comments (post_id, author_id, body)
      SELECT p.id, 1, '댓글' FROM posts p
      CROSS JOIN LATERAL generate_series(1, 26 - substring(p.title FROM '추가 글 (\\d+)')::int)
      WHERE p.title LIKE '추가 글 %';
  `);
}

const extra = (from: number, to: number) => {
  const step = from <= to ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => `추가 글 ${from + i * step}`);
};
// seedSortPosts와 seedExtraPosts를 함께 넣었을 때의 댓글순 30개.
const allByComments = [
  ...extra(1, 22),
  "장비 추천", "추가 글 23", "일정 안내", "추가 글 24", "모임 공지", "추가 글 25", "새 글", "모임 후기",
];

const sortNav = (page: Page) => page.getByRole("navigation", { name: "정렬" });
const sortLink = (page: Page, name: "최신순" | "조회순" | "댓글순") => sortNav(page).getByRole("link", { name, exact: true });
const searchForm = (page: Page) => page.getByRole("search", { name: "게시글 검색" });
const pager = (page: Page) => page.getByRole("navigation", { name: "페이지 이동" });
// 머리글 행(columnheader)을 뺀 데이터 행.
const dataRows = (page: Page) =>
  page.getByRole("table", { name: "게시글 목록" }).getByRole("row").filter({ has: page.getByRole("cell") });

async function titles(page: Page): Promise<string[]> {
  return Promise.all(
    (await dataRows(page).all()).map(async (row) => (await row.getByRole("link").first().textContent()) ?? ""),
  );
}

// expectSort는 고른 정렬 하나에만 aria-current="true"가 있는지 본다.
async function expectSort(page: Page, current: "최신순" | "조회순" | "댓글순") {
  for (const name of ["최신순", "조회순", "댓글순"] as const) {
    if (name === current) {
      await expect(sortLink(page, name)).toHaveAttribute("aria-current", "true");
    } else {
      await expect(sortLink(page, name)).not.toHaveAttribute("aria-current");
    }
  }
}

// expectList는 주소가 목록(/)이고 쿼리가 params와 같은지 본다. 쿼리 순서는 보지 않는다.
async function expectList(page: Page, params: Record<string, string>) {
  await expect.poll(() => {
    const url = new URL(page.url());
    return { path: url.pathname, query: [...url.searchParams].sort() };
  }).toEqual({ path: "/", query: Object.entries(params).sort() });
}

async function search(page: Page, field: "제목+내용" | "제목" | "작성자", q: string) {
  await searchForm(page).getByLabel("검색 조건").selectOption({ label: field });
  await searchForm(page).getByLabel("검색어").fill(q);
  await searchForm(page).getByRole("button", { name: "검색", exact: true }).click();
}

test("정렬을 고르지 않으면 최신순으로 보인다", async ({ page }) => {
  seedSortPosts();

  await page.goto("/");

  await expect.poll(() => titles(page)).toEqual(latest);
  await expectSort(page, "최신순");
});

test("조회순을 고르면 조회수가 많은 글부터 보인다", async ({ page }) => {
  seedSortPosts();

  await page.goto("/");
  await sortLink(page, "조회순").click();

  await expectList(page, { sort: "views" });
  // 조회수가 같은 일정 안내와 모임 후기는 최신순이다.
  await expect.poll(() => titles(page)).toEqual(byViews);
  await expectSort(page, "조회순");
});

test("댓글순을 고르면 댓글 수가 많은 글부터 보인다", async ({ page }) => {
  seedSortPosts();

  await page.goto("/");
  await sortLink(page, "댓글순").click();

  await expectList(page, { sort: "comments" });
  // 모임 후기는 삭제된 댓글만 있어 0개다.
  await expect.poll(() => titles(page)).toEqual(byComments);
  await expectSort(page, "댓글순");
});

test("댓글순을 고른 채 검색해도 댓글 수가 많은 글부터 보인다", async ({ page }) => {
  seedSortPosts();

  await page.goto("/");
  await sortLink(page, "댓글순").click();
  await expectList(page, { sort: "comments" });
  await search(page, "제목", "모임");

  await expectList(page, { field: "title", q: "모임", sort: "comments" });
  await expect.poll(() => titles(page)).toEqual(["모임 공지", "모임 후기"]);
  await expectSort(page, "댓글순");

  await sortLink(page, "최신순").click();
  await expectList(page, { field: "title", q: "모임" });
  await expect.poll(() => titles(page)).toEqual(["모임 후기", "모임 공지"]);
  await expectSort(page, "최신순");
});

test("댓글순을 고른 채 다음 페이지로 가도 댓글 수가 많은 글부터 보인다", async ({ page }) => {
  seedSortPosts();
  seedExtraPosts();

  await page.goto("/");
  await sortLink(page, "댓글순").click();
  await expect.poll(() => titles(page)).toEqual(allByComments.slice(0, 20));
  await pager(page).getByRole("link", { name: "2페이지", exact: true }).click();

  await expectList(page, { sort: "comments", page: "2" });
  await expect.poll(() => titles(page)).toEqual(allByComments.slice(20));
  await expectSort(page, "댓글순");

  // 검색 결과의 2페이지도 같은 정렬이다.
  await search(page, "제목", "추가");
  await expectList(page, { field: "title", q: "추가", sort: "comments" });
  await expect.poll(() => titles(page)).toEqual(extra(1, 20));
  await pager(page).getByRole("link", { name: "2페이지", exact: true }).click();
  await expectList(page, { field: "title", q: "추가", sort: "comments", page: "2" });
  await expect.poll(() => titles(page)).toEqual(extra(21, 25));

  // 2페이지에서 정렬을 바꾸면 같은 검색의 1페이지다.
  await sortLink(page, "조회순").click();
  await expectList(page, { field: "title", q: "추가", sort: "views" });
  await expect.poll(() => titles(page)).toEqual(extra(25, 6));
  await expectSort(page, "조회순");
});

test("목록 안의 안내 링크는 정렬을 이어 간다", async ({ page }) => {
  seedSortPosts();

  await page.goto("/");
  await sortLink(page, "조회순").click();
  await expectList(page, { sort: "views" });
  await search(page, "제목", "없는말");
  await expect(page.getByText("‘없는말’ 검색 결과가 없어요")).toBeVisible();
  await expectSort(page, "조회순");
  await page.getByRole("link", { name: "전체 목록 보기" }).click();

  await expectList(page, { sort: "views" });
  await expect.poll(() => titles(page)).toEqual(byViews);

  // 준비: 댓글순인 채 마지막 페이지를 넘는 주소.
  await page.goto("/?sort=comments&page=9");
  await expect(page.getByText("9페이지에는 게시글이 없어요")).toBeVisible();
  await expectSort(page, "댓글순");
  await page.getByRole("link", { name: "첫 페이지로" }).click();

  await expectList(page, { sort: "comments" });
  await expect.poll(() => titles(page)).toEqual(byComments);
});

test("게시글이 없어도 정렬 줄이 보인다", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("아직 게시글이 없어요")).toBeVisible();
  await expectSort(page, "최신순");

  await sortLink(page, "조회순").click();

  await expectList(page, { sort: "views" });
  await expect(page.getByText("아직 게시글이 없어요")).toBeVisible();
  await expectSort(page, "조회순");
});

test("로그인한 뒤 돌아오면 고른 정렬이다", async ({ page }) => {
  seedSortPosts();

  await page.goto("/");
  await sortLink(page, "댓글순").click();
  await expectList(page, { sort: "comments" });
  await page.getByRole("banner").getByRole("link", { name: "로그인" }).click();
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(memberPassword);
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page.getByRole("banner")).toContainText(`${nickname} 님`);
  await expectList(page, { sort: "comments" });
  await expect.poll(() => titles(page)).toEqual(byComments);
  await expectSort(page, "댓글순");
});

test("목록을 떠났다가 돌아오면 최신순이다", async ({ page }) => {
  seedSortPosts();

  await page.goto("/");
  await sortLink(page, "댓글순").click();
  await expectList(page, { sort: "comments" });
  await page.getByRole("link", { name: "장비 추천" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "장비 추천" })).toBeVisible();
  await page.getByRole("link", { name: "목록으로" }).click();

  await expectList(page, {});
  await expect.poll(() => titles(page)).toEqual(latest);
  await expectSort(page, "최신순");

  await sortLink(page, "댓글순").click();
  await expectList(page, { sort: "comments" });
  await page.getByRole("banner").getByRole("link", { name: "COMMUNITY" }).click();

  await expectList(page, {});
  await expect.poll(() => titles(page)).toEqual(latest);
  await expectSort(page, "최신순");
});

test("뒤로 가기를 하면 그 주소의 정렬로 보인다", async ({ page }) => {
  seedSortPosts();

  await page.goto("/");
  await sortLink(page, "댓글순").click();
  await expectList(page, { sort: "comments" });
  await page.getByRole("link", { name: "장비 추천" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "장비 추천" })).toBeVisible();
  await page.goBack();

  await expectList(page, { sort: "comments" });
  await expect.poll(() => titles(page)).toEqual(byComments);
  await expectSort(page, "댓글순");

  await sortLink(page, "조회순").click();
  await expectList(page, { sort: "views" });
  await sortLink(page, "댓글순").click();
  await expectList(page, { sort: "comments" });
  await page.goBack();

  await expectList(page, { sort: "views" });
  await expect.poll(() => titles(page)).toEqual(byViews);
  await expectSort(page, "조회순");
  // 검색창의 숨긴 정렬도 그 주소의 값이다(tasks.md T008 "구현 시 확인").
  await search(page, "제목", "모임");
  await expectList(page, { field: "title", q: "모임", sort: "views" });
  await expect.poll(() => titles(page)).toEqual(["모임 공지", "모임 후기"]);
});

test("글을 등록한 뒤 뒤로 가기를 하면 글쓰기를 누른 목록의 정렬이다", async ({ page }) => {
  seedSortPosts();
  await logIn(page, email, nickname);

  await sortLink(page, "댓글순").click();
  await expectList(page, { sort: "comments" });
  await page.getByRole("link", { name: "글쓰기" }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);
  await page.getByLabel("제목", { exact: true }).fill("등록한 글");
  await page.getByLabel("내용", { exact: true }).fill("본문");
  await page.getByRole("button", { name: "등록" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "등록한 글" })).toBeVisible();
  await page.goBack();

  await expectList(page, { sort: "comments" });
  // 댓글이 없는 새 글은 댓글 0개인 글 가운데 가장 최근이다.
  await expect.poll(() => titles(page)).toEqual(["장비 추천", "일정 안내", "모임 공지", "등록한 글", "새 글", "모임 후기"]);
  await expectSort(page, "댓글순");

  await sortLink(page, "최신순").click();
  await expectList(page, {});
  await expect.poll(() => titles(page)).toEqual(["등록한 글", ...latest]);
});

test("정렬 값이 잘못되면 최신순이다", async ({ page }) => {
  seedSortPosts();

  for (const path of ["/?sort=popular", "/?sort=views&sort=comments"]) {
    // 준비: 잘못된 정렬 주소를 바로 연다.
    await page.goto(path);
    await expect.poll(() => titles(page)).toEqual(latest);
    await expectSort(page, "최신순");
  }
});
