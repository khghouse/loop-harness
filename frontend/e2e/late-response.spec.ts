import { expect, type Page, test } from "@playwright/test";

import { logIn } from "./auth";
import { deleteSessions, insertMember, insertPost, memberPassword, postCount, postDeleted, resetDb, viewCount } from "./db";
import { holdResponse } from "./hold-response";
import { waitForQuiet } from "./quiet";

// 응답을 기다리다 화면을 떠난 경우(QA 탐색 결함 8, 질문 3). 늦게 온 응답은 화면을 옮기지 않고 보던 글의 조회수를 올리지 않는다.

const email = "minji@example.com";
const nickname = "푸른고래";
const mine = "내가 쓴 글";
const other = "읽고 있는 글";
const listURL = /:\d+\/$/;

test.beforeEach(() => {
  resetDb();
});

function seed() {
  const me = insertMember(email, nickname);
  return { otherPost: insertPost(me, other, "다른 본문"), myPost: insertPost(me, mine, "처음 본문") };
}

function visible(page: Page, name: string) {
  return page.getByRole("heading", { level: 1, name });
}

function row(page: Page, title: string) {
  return page.getByRole("link", { name: title, exact: true });
}

async function openPost(page: Page, title: string) {
  await row(page, title).click();
  await expect(visible(page, title)).toBeVisible();
}

async function write(page: Page, title: string, body: string) {
  await page.getByLabel("제목", { exact: true }).fill(title);
  await page.getByLabel("내용", { exact: true }).fill(body);
}

// 붙잡은 응답을 보내고, 그 응답으로 생길 수 있는 요청까지 끝나기를 기다린다.
async function deliver(page: Page, url: string, release: () => void) {
  const arrived = page.waitForResponse(url);
  release();
  await arrived;
  await waitForQuiet(page);
}

// 떠났던 작성 화면을 다시 연다. 서버 응답이 오기 전에 채운 글자는 지워질 수 있어 응답을 기다린다.
async function reopenWrite(page: Page) {
  const opened = page.waitForResponse(/\/posts\/new\?_rsc=/);
  await page.getByRole("link", { name: "글쓰기" }).click();
  await (await opened).finished();
}

async function confirmDelete(page: Page) {
  await page.getByRole("article").getByRole("button", { name: "삭제" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "삭제", exact: true }).click();
}

test("글 삭제 응답을 기다리다 다른 글을 열면 그 글이 그대로 있고, 돌아간 목록에는 지운 글이 없다", async ({ page }) => {
  const { otherPost, myPost } = seed();
  await logIn(page, email, nickname);
  await openPost(page, mine);
  const url = `**/api/posts/${myPost}`;
  const { processed, release } = await holdResponse(page, url);
  await confirmDelete(page);
  await processed;
  await page.goBack();
  await openPost(page, other);
  expect(viewCount(otherPost)).toBe(1);

  await deliver(page, url, release);
  await expect(page).toHaveURL(new RegExp(`/posts/${otherPost}$`));
  await expect(visible(page, other)).toBeVisible();
  expect(viewCount(otherPost)).toBe(1);

  // 삭제 전에 보던 목록으로 돌아가도 지운 글이 없고(post-manage plan.md 3절 "삭제 뒤 남은 화면"), 앞으로 가도 조회수가 오르지 않는다.
  await page.goBack();
  await expect(row(page, other)).toBeVisible();
  await expect(row(page, mine)).toHaveCount(0);
  await waitForQuiet(page);
  await page.goForward();
  await expect(visible(page, other)).toBeVisible();
  await waitForQuiet(page);
  expect(viewCount(otherPost)).toBe(1);
});

test("글 삭제 응답을 기다리다 목록으로 가면 응답이 올 때 지운 글이 사라지고, 앞으로 가면 찾을 수 없는 글이다", async ({ page }) => {
  const { myPost } = seed();
  await logIn(page, email, nickname);
  await openPost(page, mine);
  const url = `**/api/posts/${myPost}`;
  const { processed, release } = await holdResponse(page, url);
  await confirmDelete(page);
  await processed;
  await page.goBack();
  await expect(row(page, mine)).toBeVisible();

  await deliver(page, url, release);
  await expect(row(page, mine)).toHaveCount(0);
  await expect(row(page, other)).toBeVisible();

  await page.goForward();
  await expect(visible(page, "게시글을 찾을 수 없어요")).toBeVisible();
  await expect(visible(page, mine)).toHaveCount(0);
});

test("글 삭제 응답을 기다리다 떠났다가 응답 전에 돌아오면 목록으로 간다", async ({ page }) => {
  const { myPost } = seed();
  await logIn(page, email, nickname);
  await openPost(page, mine);
  const url = `**/api/posts/${myPost}`;
  const { processed, release } = await holdResponse(page, url);
  await confirmDelete(page);
  await processed;
  await page.goBack();
  await expect(row(page, mine)).toBeVisible();
  await page.goForward();
  await expect(visible(page, mine)).toBeVisible();

  await deliver(page, url, release);
  await expect(page).toHaveURL(listURL);
  await expect(row(page, other)).toBeVisible();
  await expect(row(page, mine)).toHaveCount(0);
});

test("글 등록 응답을 기다리다 뒤로 가서 다른 글을 열면 그 글이 그대로 있고, 돌아간 목록에는 새 글이 있다", async ({ page }) => {
  const { otherPost } = seed();
  await logIn(page, email, nickname);
  const { processed, release } = await holdResponse(page, "**/api/posts");
  await page.getByRole("link", { name: "글쓰기" }).click();
  await write(page, "늦게 등록된 글", "본문");
  // 뒤로 가기로 등록이 처리되기 전에 받은 목록을 다시 본다.
  await page.getByRole("button", { name: "등록" }).click();
  await processed;
  await page.goBack();
  await openPost(page, other);
  expect(viewCount(otherPost)).toBe(1);

  await deliver(page, "**/api/posts", release);
  await expect(page).toHaveURL(new RegExp(`/posts/${otherPost}$`));
  await expect(visible(page, other)).toBeVisible();
  expect(viewCount(otherPost)).toBe(1);

  await page.goBack();
  await expect(row(page, "늦게 등록된 글")).toBeVisible();
});

test("글 등록 응답을 기다리다 새 글을 쓰기 시작하면 쓰던 글이 남는다", async ({ page }) => {
  seed();
  await logIn(page, email, nickname);
  const { processed, release } = await holdResponse(page, "**/api/posts");
  await page.getByRole("link", { name: "글쓰기" }).click();
  await write(page, "첫 글", "첫 본문");
  await page.getByRole("button", { name: "등록" }).click();
  await processed;
  await page.getByRole("link", { name: "취소" }).click();
  await expect(page).toHaveURL(listURL);
  await reopenWrite(page);
  await write(page, "둘째 글", "둘째 본문");

  await deliver(page, "**/api/posts", release);
  await expect(page).toHaveURL(/\/posts\/new$/);
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue("둘째 글");
  await expect(page.getByLabel("내용", { exact: true })).toHaveValue("둘째 본문");
  await page.getByRole("button", { name: "등록" }).click();
  await expect(visible(page, "둘째 글")).toBeVisible();
  expect(postCount()).toBe(4);
});

test("빈 글의 등록 응답을 기다리다 새 글을 쓰기 시작하면 늦게 온 오류가 보이지 않는다", async ({ page }) => {
  seed();
  await logIn(page, email, nickname);
  const { processed, release } = await holdResponse(page, "**/api/posts");
  await page.getByRole("link", { name: "글쓰기" }).click();
  await page.getByRole("button", { name: "등록" }).click();
  await processed;
  await page.getByRole("link", { name: "취소" }).click();
  await expect(page).toHaveURL(listURL);
  await reopenWrite(page);
  await page.getByLabel("내용", { exact: true }).fill("둘째 본문");

  await deliver(page, "**/api/posts", release);
  await expect(page.getByLabel("내용", { exact: true })).toBeFocused();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("제목을 입력해 주세요.")).toHaveCount(0);
});

async function saveAndCancel(page: Page, myPost: number) {
  await logIn(page, email, nickname);
  await openPost(page, mine);
  await page.getByRole("link", { name: "수정" }).click();
  const url = `**/api/posts/${myPost}`;
  const { processed, release } = await holdResponse(page, url);
  await write(page, "저장한 제목", "저장한 본문");
  await page.getByRole("button", { name: "저장" }).click();
  await processed;
  await page.getByRole("link", { name: "취소" }).click();
  await expect(visible(page, "저장한 제목")).toBeVisible();
  return { url, release };
}

test("글 저장 응답을 기다리다 취소로 상세에 가면 응답이 와도 조회수가 더 오르지 않는다", async ({ page }) => {
  const { myPost } = seed();
  const { url, release } = await saveAndCancel(page, myPost);
  expect(viewCount(myPost)).toBe(2);

  await deliver(page, url, release);
  await expect(visible(page, "저장한 제목")).toBeVisible();
  expect(viewCount(myPost)).toBe(2);

  // 떠난 수정 화면으로 돌아가면 저장한 값이다. 저장 전 값이면 다시 저장할 때 글이 되돌아간다.
  await page.goBack();
  await expect(page).toHaveURL(/\/edit$/);
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue("저장한 제목");
  await expect(page.getByLabel("내용", { exact: true })).toHaveValue("저장한 본문");
});

test("글 저장 응답을 기다리다 취소하고 다시 고치기 시작하면 고치던 내용이 남는다", async ({ page }) => {
  const { myPost } = seed();
  const { url, release } = await saveAndCancel(page, myPost);
  await page.getByRole("link", { name: "수정" }).click();
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue("저장한 제목");
  await page.getByLabel("내용", { exact: true }).fill("다시 고치는 본문");

  await deliver(page, url, release);
  await expect(page).toHaveURL(/\/edit$/);
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue("저장한 제목");
  await expect(page.getByLabel("내용", { exact: true })).toHaveValue("다시 고치는 본문");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByRole("article").getByText("다시 고치는 본문")).toBeVisible();
});

test("로그인 응답을 기다리다 떠나면 보던 화면에 그대로 있고, 목록에서는 머리글이 닉네임으로 바뀐다", async ({ page }) => {
  const { otherPost } = seed();
  await page.goto("/login?next=%2Fposts%2Fnew");
  const { processed, release } = await holdResponse(page, "**/api/sessions");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(memberPassword);
  await page.getByRole("main").getByRole("button", { name: "로그인" }).click();
  await processed;
  // Playwright는 붙잡은 응답의 쿠키를 미리 넣는다. 지워서 응답이 올 때 로그인되게 한다.
  await page.context().clearCookies();
  await page.getByRole("banner").getByRole("link").first().click();
  await openPost(page, other);
  await expect(page.getByRole("banner").getByRole("link", { name: "로그인" })).toBeVisible();

  await deliver(page, "**/api/sessions", release);
  await expect(page).toHaveURL(new RegExp(`/posts/${otherPost}$`));
  await expect(visible(page, other)).toBeVisible();
  expect(viewCount(otherPost)).toBe(1);
  await page.goBack();
  await expect(page.getByRole("banner")).toContainText(`${nickname} 님`);
});

test("가입 응답을 기다리다 떠나면 보던 화면에 그대로 있다", async ({ page }) => {
  const { otherPost } = seed();
  await page.goto("/signup");
  const { processed, release } = await holdResponse(page, "**/api/members");
  await page.getByLabel("이메일").fill("new@example.com");
  await page.getByLabel("닉네임").fill("새회원");
  await page.getByLabel("비밀번호", { exact: true }).fill(memberPassword);
  await page.getByLabel("비밀번호 확인").fill(memberPassword);
  await page.getByRole("button", { name: "가입하기" }).click();
  await processed;
  await page.getByRole("banner").getByRole("link").first().click();
  await openPost(page, other);

  await deliver(page, "**/api/members", release);
  await expect(page).toHaveURL(new RegExp(`/posts/${otherPost}$`));
  await expect(visible(page, other)).toBeVisible();
  expect(viewCount(otherPost)).toBe(1);
});

test("세션이 끝난 줄 모르고 댓글을 등록하다 떠나면 로그인 화면으로 가지 않는다", async ({ page }) => {
  const { otherPost, myPost } = seed();
  await logIn(page, email, nickname);
  await openPost(page, mine);
  deleteSessions(email);
  const url = `**/api/posts/${myPost}/comments`;
  const { processed, release } = await holdResponse(page, url);
  await page.getByRole("textbox", { name: "댓글 입력" }).fill("댓글");
  await page.getByRole("region", { name: /^댓글/ }).getByRole("button", { name: "등록" }).click();
  await processed;
  await page.goBack();
  await openPost(page, other);

  await deliver(page, url, release);
  await expect(page).toHaveURL(new RegExp(`/posts/${otherPost}$`));
  await expect(visible(page, other)).toBeVisible();
  expect(viewCount(otherPost)).toBe(1);
});

test("세션이 끝난 줄 모르고 글을 지우다 떠나면 로그인 화면으로 가지 않는다", async ({ page }) => {
  const { otherPost, myPost } = seed();
  await logIn(page, email, nickname);
  await openPost(page, mine);
  deleteSessions(email);
  const url = `**/api/posts/${myPost}`;
  const { processed, release } = await holdResponse(page, url);
  await confirmDelete(page);
  await processed;
  await page.goBack();
  await openPost(page, other);

  await deliver(page, url, release);
  await expect(page).toHaveURL(new RegExp(`/posts/${otherPost}$`));
  expect(viewCount(otherPost)).toBe(1);
  expect(postDeleted(myPost)).toBe(false);
});

test("정렬이 다른 두 목록을 거쳐 글을 지우고 떠나면 더 앞의 목록에도 지운 글이 없다", async ({ page }) => {
  const { myPost } = seed();
  await logIn(page, email, nickname);
  await page.getByRole("link", { name: "조회순" }).click();
  await expect(page).toHaveURL(/sort=/);
  await openPost(page, mine);
  const url = `**/api/posts/${myPost}`;
  const { processed, release } = await holdResponse(page, url);
  await confirmDelete(page);
  await processed;
  await page.goBack();
  await expect(page).toHaveURL(/sort=/);
  await deliver(page, url, release);
  await expect(row(page, mine)).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(listURL);
  await expect(row(page, other)).toBeVisible();
  await expect(row(page, mine)).toHaveCount(0);
});

test("떠난 뒤 지운 글의 상세는 다른 글을 여러 개 보고 돌아와도 보이지 않는다", async ({ page }) => {
  const { myPost } = seed();
  for (const n of [1, 2, 3]) insertPost(1, `사이 글 ${n}`, "본문");
  await logIn(page, email, nickname);
  // 지울 글을 한 번 보고 목록으로 나와, 지운 뒤에도 그 상세가 기록에 남게 한다.
  await openPost(page, mine);
  await page.getByRole("link", { name: "목록으로" }).click();
  await openPost(page, mine);
  const url = `**/api/posts/${myPost}`;
  const { processed, release } = await holdResponse(page, url);
  await confirmDelete(page);
  await processed;
  // 팝업이 화면을 덮고 있어 뒤로 가기로 떠난다.
  await page.goBack();
  await expect(row(page, mine)).toBeVisible();
  await deliver(page, url, release);
  for (const n of [1, 2, 3]) {
    await openPost(page, `사이 글 ${n}`);
    await page.getByRole("link", { name: "목록으로" }).click();
    await expect(page).toHaveURL(listURL);
  }
  // 기록: 목록, 지운 글, 목록, (사이 글, 목록) 세 번. 이동마다 화면이 바뀐 뒤에 다음으로 간다.
  for (const title of ["사이 글 3", "사이 글 2", "사이 글 1"]) {
    await page.goBack();
    await expect(visible(page, title)).toBeVisible();
    await page.goBack();
    await expect(row(page, other)).toBeVisible();
  }
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/posts/${myPost}$`));
  await expect(visible(page, "게시글을 찾을 수 없어요")).toBeVisible();
  await expect(visible(page, mine)).toHaveCount(0);
});

test("먼저 보낸 저장의 응답이 나중에 와도 나중에 저장한 제목이 남는다", async ({ page }) => {
  const { myPost } = seed();
  const { url, release } = await saveAndCancel(page, myPost);
  await page.getByRole("link", { name: "수정" }).click();
  // 둘째 저장부터는 붙잡지 않는다.
  await page.route(url, (route) => route.continue());
  await page.getByLabel("제목", { exact: true }).fill("나중 제목");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(visible(page, "나중 제목")).toBeVisible();
  await page.getByRole("link", { name: "수정" }).click();
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue("나중 제목");
  await page.getByLabel("내용", { exact: true }).fill("고치는 본문");

  const arrived = page.waitForResponse(url);
  release();
  await arrived;
  await waitForQuiet(page);
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue("나중 제목");
  await expect(page.getByLabel("내용", { exact: true })).toHaveValue("고치는 본문");
});

test("댓글 등록 응답을 기다리다 목록으로 가면 응답이 올 때 목록의 댓글 수가 바뀐다", async ({ page }) => {
  const { myPost } = seed();
  await logIn(page, email, nickname);
  await openPost(page, mine);
  const url = `**/api/posts/${myPost}/comments`;
  const { processed, release } = await holdResponse(page, url);
  await page.getByRole("textbox", { name: "댓글 입력" }).fill("댓글");
  await page.getByRole("region", { name: /^댓글/ }).getByRole("button", { name: "등록" }).click();
  await processed;
  await page.goBack();
  await expect(row(page, mine)).toBeVisible();
  await expect(page.getByText("[1]")).toHaveCount(0);

  await deliver(page, url, release);
  await expect(page.getByText("[1]")).toBeVisible();
});

async function saveAndGoBack(page: Page, myPost: number) {
  await logIn(page, email, nickname);
  await openPost(page, mine);
  await page.getByRole("link", { name: "수정" }).click();
  const url = `**/api/posts/${myPost}`;
  const { processed, release } = await holdResponse(page, url);
  await write(page, "저장한 제목", "저장한 본문");
  await page.getByRole("button", { name: "저장" }).click();
  await processed;
  await page.goBack();
  await expect(visible(page, mine)).toBeVisible();
  return { url, release };
}

test("글 저장 응답을 기다리다 뒤로 가기로 상세에 가면 응답이 올 때 저장한 내용이 보이고 조회수는 한 번만 오른다", async ({ page }) => {
  const { myPost } = seed();
  const { url, release } = await saveAndGoBack(page, myPost);

  await deliver(page, url, release);
  await expect(visible(page, "저장한 제목")).toBeVisible();
  await expect(page.getByRole("article").getByText("저장한 본문")).toBeVisible();
  expect(viewCount(myPost)).toBe(2);
  // 한 번 받은 뒤에는 떠났다가 돌아와도 다시 받지 않는다.
  await page.goBack();
  await expect(row(page, "저장한 제목")).toBeVisible();
  await page.goForward();
  await expect(visible(page, "저장한 제목")).toBeVisible();
  await waitForQuiet(page);
  expect(viewCount(myPost)).toBe(2);
});

test("목록에서 글을 여는 중에 늦은 응답이 와도 그 글이 열리고, 돌아간 목록에는 지운 글이 없다", async ({ page }) => {
  const { otherPost, myPost } = seed();
  await logIn(page, email, nickname);
  await openPost(page, mine);
  const url = `**/api/posts/${myPost}`;
  const { processed, release } = await holdResponse(page, url);
  await confirmDelete(page);
  await processed;
  await page.goBack();
  await expect(row(page, other)).toBeVisible();
  const detail = await holdResponse(page, `**/posts/${otherPost}?_rsc=*`);
  await row(page, other).click();
  await detail.processed;
  const arrived = page.waitForResponse(url);
  release();
  await arrived;
  // 다시 받기가 이동을 버렸는지 보려면 응답이 처리된 뒤에 상세를 보내야 한다. 화면 변화가 없어 두 프레임을 기다린다.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  detail.release();
  await expect(visible(page, other)).toBeVisible();
  await waitForQuiet(page);
  expect(viewCount(otherPost)).toBe(1);

  await page.goBack();
  await expect(row(page, other)).toBeVisible();
  await expect(row(page, mine)).toHaveCount(0);
});

test("고치기 전 상세에서 댓글을 등록하고 또 쓰는 중에 저장 응답이 오면 저장한 내용이 보이고 쓰던 댓글이 남는다", async ({ page }) => {
  const { myPost } = seed();
  const { url, release } = await saveAndGoBack(page, myPost);
  const input = page.getByRole("textbox", { name: "댓글 입력" });
  await input.fill("등록한 댓글");
  await page.getByRole("region", { name: /^댓글/ }).getByRole("button", { name: "등록" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "댓글 1" })).toBeVisible();
  await input.fill("쓰던 댓글");

  await deliver(page, url, release);
  await expect(visible(page, "저장한 제목")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "댓글 1" })).toBeVisible();
  await expect(input).toHaveValue("쓰던 댓글");

  // 링크로 새로 들어오면 전처럼 빈 입력창이다.
  await page.getByRole("link", { name: "목록으로" }).click();
  await openPost(page, "저장한 제목");
  await expect(input).toHaveValue("");
});

test("저장한 글을 원래대로 되돌려 저장하면 먼저 보낸 저장의 늦은 응답이 와도 상세를 다시 받지 않는다", async ({ page }) => {
  const { myPost } = seed();
  const { url, release } = await saveAndCancel(page, myPost);
  await page.getByRole("link", { name: "수정" }).click();
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue("저장한 제목");
  await page.route(url, (route) => route.continue());
  await write(page, mine, "처음 본문");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(visible(page, mine)).toBeVisible();
  expect(viewCount(myPost)).toBe(3);

  await deliver(page, url, release);
  await expect(visible(page, mine)).toBeVisible();
  expect(viewCount(myPost)).toBe(3);
});

test("저장을 두 번 하고 모두 응답 전에 떠나면 나중에 저장한 상세를 다시 받지 않는다", async ({ page }) => {
  const { myPost } = seed();
  const first = await saveAndCancel(page, myPost);
  await page.getByRole("link", { name: "수정" }).click();
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue("저장한 제목");
  const second = await holdResponse(page, first.url);
  await page.getByLabel("제목", { exact: true }).fill("나중 제목");
  await page.getByRole("button", { name: "저장" }).click();
  await second.processed;
  await page.getByRole("link", { name: "취소" }).click();
  await expect(visible(page, "나중 제목")).toBeVisible();
  expect(viewCount(myPost)).toBe(3);

  // 둘째 요청을 아직 붙잡고 있어 waitForQuiet로 기다릴 수 없다. 다시 받았으면 아래 조회수에 남는다.
  const arrived = page.waitForResponse(first.url);
  first.release();
  await arrived;
  await deliver(page, first.url, second.release);
  await expect(visible(page, "나중 제목")).toBeVisible();
  expect(viewCount(myPost)).toBe(3);
});

test("나중에 보낸 저장이 실패하면 먼저 보낸 저장의 늦은 응답으로 저장한 내용이 보인다", async ({ page }) => {
  const { myPost } = seed();
  const { url, release } = await saveAndGoBack(page, myPost);
  await page.getByRole("link", { name: "수정" }).click();
  await expect(page.getByLabel("제목", { exact: true })).toHaveValue("저장한 제목");
  await page.route(url, (route) => route.continue());
  await page.getByLabel("제목", { exact: true }).fill("");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("제목을 입력해 주세요.")).toBeVisible();
  await page.goBack();
  await expect(visible(page, mine)).toBeVisible();

  await deliver(page, url, release);
  await expect(visible(page, "저장한 제목")).toBeVisible();
});
