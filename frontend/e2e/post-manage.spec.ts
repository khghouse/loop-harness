import { expect, type Page, test } from "@playwright/test";

import { logIn } from "./auth";
import { deleteSessions, insertAdmin, insertMember, insertPost, memberPassword, resetDb, sql, viewCount } from "./db";

const aEmail = "a@example.com";
const aNickname = "산책하는곰";
const bEmail = "b@example.com";
const bNickname = "주말등산러";
const adminEmail = "admin@example.com";
const adminNickname = "관리자";

const aTitle = "북한산 둘레길 후기";
const aBody = "첫 줄\n둘째 줄";

const formAlert = "입력하지 않은 항목이 있어요. 표시된 항목을 확인해 주세요.";
const titleMax = "제목은 50자까지 입력할 수 있어요.";
const bodyMax = "내용은 5,000자까지 입력할 수 있어요. 더 이상 입력되지 않아요.";

test.beforeEach(() => {
  resetDb();
});

// 회원 A, B와 관리자, A의 글과 관리자의 글을 넣는다.
function seedManage() {
  const aId = insertMember(aEmail, aNickname);
  insertMember(bEmail, bNickname);
  const adminId = insertAdmin(adminEmail, adminNickname);
  const adminPost = insertPost(adminId, "관리자의 공지", "공지 본문");
  const aPost = insertPost(aId, aTitle, aBody);
  return { aId, adminId, aPost, adminPost };
}

function article(page: Page) {
  return page.getByRole("article");
}

function editLink(page: Page) {
  return article(page).getByRole("link", { name: "수정" });
}

function deleteButton(page: Page) {
  return article(page).getByRole("button", { name: "삭제" });
}

function titleInput(page: Page) {
  return page.getByLabel("제목", { exact: true });
}

function bodyInput(page: Page) {
  return page.getByLabel("내용", { exact: true });
}

function saveButton(page: Page) {
  return page.getByRole("button", { name: "저장" });
}

function editPath(id: number) {
  return new RegExp(`/posts/${id}/edit$`);
}

function loginForEdit(id: number) {
  return new RegExp(`/login\\?next=%2Fposts%2F${id}%2Fedit$`);
}

// 목록에서 게시글 제목을 눌러 상세를 연다.
async function openPost(page: Page, title: string) {
  await page.getByRole("link", { name: title }).click();
  await expect(article(page).getByRole("heading", { level: 1, name: title })).toBeVisible();
}

// 상세의 수정을 눌러 수정 화면을 연다.
async function clickEdit(page: Page, id: number) {
  await editLink(page).click();
  await expect(page).toHaveURL(editPath(id));
  await expect(page.getByRole("heading", { level: 1, name: "글 수정" })).toBeVisible();
}

// A로 로그인해 A의 글 상세에서 수정 화면을 연다.
async function openEditAsA(page: Page, id: number, title = aTitle) {
  await logIn(page, aEmail, aNickname);
  await openPost(page, title);
  await clickEdit(page, id);
}

// 남은 요청이 끝나기를 기다린다. 두 번째 요청이 "없음"을 보려면 기다릴 화면 변화가 없다.
async function settle(page: Page) {
  // eslint-disable-next-line playwright/no-networkidle -- 위 이유
  await page.waitForLoadState("networkidle");
}

test("작성자가 수정을 누르면 기존 제목과 내용이 채워진 수정 화면이 열린다", async ({ page }) => {
  const { aPost } = seedManage();
  await logIn(page, aEmail, aNickname);
  await openPost(page, aTitle);
  await settle(page);
  const views = viewCount(aPost);
  expect(views).toBe(1);

  await clickEdit(page, aPost);
  await expect(page).toHaveTitle(/글 수정/);
  await expect(titleInput(page)).toHaveValue(aTitle);
  await expect(bodyInput(page)).toHaveValue(aBody);
  await expect(page.getByText(`${aTitle.length} / 50`, { exact: true })).toBeVisible();
  await expect(page.getByText(`${aBody.length} / 5,000`, { exact: true })).toBeVisible();
  await expect(page.getByText(titleMax)).toBeHidden();
  // 수정 화면을 여는 것은 상세 진입이 아니다(plan.md 3절 "수정용 읽기를 따로 두는 이유").
  await settle(page);
  expect(viewCount(aPost)).toBe(views);
});

test("수정해 저장하면 상세에 바뀐 내용과 수정됨이 보인다", async ({ page }) => {
  const { aPost } = seedManage();
  await openEditAsA(page, aPost);
  await settle(page);
  const views = viewCount(aPost);

  await titleInput(page).fill("북한산 둘레길 다시 쓴 후기");
  await bodyInput(page).fill("고친 첫 줄\n고친 둘째 줄");
  await saveButton(page).click();

  await expect(page).toHaveURL(new RegExp(`/posts/${aPost}$`));
  await expect(article(page).getByRole("heading", { level: 1, name: "북한산 둘레길 다시 쓴 후기" })).toBeVisible();
  await expect(article(page).getByText("고친 첫 줄")).toHaveText(/^고친 첫 줄\n고친 둘째 줄$/, { useInnerText: true });
  await expect(article(page).getByText("수정됨", { exact: true })).toBeVisible();
  const updated = sql(`SELECT to_char(updated_at AT TIME ZONE 'Asia/Seoul', 'YYYY.MM.DD HH24:MI') FROM posts WHERE id = ${aPost};`).trim();
  await expect(article(page).getByText(updated, { exact: true }).last()).toBeVisible();
  // 저장 뒤 상세 이동은 상세 진입이라 한 번만 오른다(plan.md 3절 "저장 성공").
  await expect(article(page)).toContainText(`조회 ${views + 1}`);
  await settle(page);
  expect(viewCount(aPost)).toBe(views + 1);

  // 뒤로 가면 수정 화면도, 수정 전 내용도 보이지 않고 조회수는 그대로다(CB-D-015).
  await page.goBack();
  await expect(page).not.toHaveURL(editPath(aPost));
  // Next.js가 떠난 화면을 Activity로 숨겨 DOM에 남기므로 보이는 요소만 본다.
  await expect(article(page).getByRole("heading", { level: 1, name: "북한산 둘레길 다시 쓴 후기" })).toBeVisible();
  await expect(titleInput(page).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText(aTitle, { exact: true }).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText("첫 줄", { exact: true }).filter({ visible: true })).toHaveCount(0);
  await settle(page);
  expect(viewCount(aPost)).toBe(views + 1);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "북한산 둘레길 다시 쓴 후기" })).toBeVisible();
  await expect(page.getByRole("link", { name: aTitle, exact: true })).toHaveCount(0);
});

test("다른 회원과 관리자에게는 남의 글 수정 버튼이 보이지 않는다", async ({ page }) => {
  const { aPost } = seedManage();

  await logIn(page, bEmail, bNickname);
  await openPost(page, aTitle);
  await expect(editLink(page)).toHaveCount(0);
  await expect(deleteButton(page)).toHaveCount(0);
  await page.goto(`/posts/${aPost}/edit`);
  await expect(page.getByRole("status").getByRole("heading", { name: "게시글을 찾을 수 없어요" })).toBeVisible();

  await page.context().clearCookies();
  await logIn(page, adminEmail, adminNickname);
  await openPost(page, aTitle);
  await expect(editLink(page)).toHaveCount(0);
  await expect(deleteButton(page)).toBeVisible();
  await page.goto(`/posts/${aPost}/edit`);
  await expect(page.getByRole("status").getByRole("heading", { name: "게시글을 찾을 수 없어요" })).toBeVisible();

  // 관리자도 자기 글은 수정하고 삭제한다(CB-D-004).
  await page.goto("/");
  await openPost(page, "관리자의 공지");
  await expect(editLink(page)).toBeVisible();
  await expect(deleteButton(page)).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/");
  await openPost(page, aTitle);
  await expect(editLink(page)).toHaveCount(0);
  await expect(deleteButton(page)).toHaveCount(0);
});

test("제목이나 내용을 비우면 작성 화면과 같은 안내가 보이고 저장되지 않는다", async ({ page }) => {
  const { aPost } = seedManage();
  await openEditAsA(page, aPost);

  await titleInput(page).fill("");
  await bodyInput(page).fill("  \n ");
  await saveButton(page).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(formAlert);
  await expect(page.getByText("제목을 입력해 주세요.", { exact: true })).toBeVisible();
  await expect(page.getByText("내용을 입력해 주세요.", { exact: true })).toBeVisible();
  await expect(titleInput(page)).toBeFocused();
  await expect(page).toHaveURL(editPath(aPost));
  expect(sql(`SELECT title, body, updated_at IS NULL FROM posts WHERE id = ${aPost};`).trim()).toBe(`${aTitle}|${aBody}|t`);
});

test("수정 화면에서도 최대 글자 수를 넘겨 입력할 수 없다", async ({ page }) => {
  const { aId, aPost } = seedManage();
  await openEditAsA(page, aPost);
  await bodyInput(page).fill("나".repeat(5001));
  await expect(bodyInput(page)).toHaveValue("나".repeat(5000));
  await expect(page.getByText(bodyMax)).toBeVisible();

  // 처음 값이 최대 글자 수이면 처음부터 안내가 보인다(plan.md 3절 "수정 화면").
  const maxTitle = "가".repeat(50);
  const maxPost = insertPost(aId, maxTitle, "다".repeat(5000));
  await page.goto("/");
  await openPost(page, maxTitle);
  await clickEdit(page, maxPost);
  await expect(page.getByText("50 / 50", { exact: true })).toBeVisible();
  await expect(page.getByText("5,000 / 5,000", { exact: true })).toBeVisible();
  await expect(page.getByText(titleMax)).toBeVisible();
  await expect(page.getByText(bodyMax)).toBeVisible();
});

test("취소하면 고친 내용은 저장되지 않고 상세로 간다", async ({ page }) => {
  const { aPost } = seedManage();
  await openEditAsA(page, aPost);
  await titleInput(page).fill("쓰다 만 제목");

  await page.getByRole("link", { name: "취소" }).click();
  await expect(page).toHaveURL(new RegExp(`/posts/${aPost}$`));
  await expect(article(page).getByRole("heading", { level: 1, name: aTitle })).toBeVisible();
  expect(sql(`SELECT title, updated_at IS NULL FROM posts WHERE id = ${aPost};`).trim()).toBe(`${aTitle}|t`);
});

test("방문자가 수정 화면 주소를 열면 로그인 뒤 수정 화면으로 돌아온다", async ({ page }) => {
  const { aPost } = seedManage();
  await page.goto(`/posts/${aPost}/edit`);
  await expect(page).toHaveURL(loginForEdit(aPost));

  await page.getByLabel("이메일").fill(aEmail);
  await page.getByLabel("비밀번호").fill(memberPassword);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(editPath(aPost));
  await expect(titleInput(page)).toHaveValue(aTitle);
  await expect(bodyInput(page)).toHaveValue(aBody);

  // proxy는 주소의 ID를 보지 않아 정수가 아닌 수정 주소도 방문자는 로그인 화면으로 간다(tasks.md T009 확인).
  await page.context().clearCookies();
  await page.goto("/posts/abc/edit");
  await expect(page).toHaveURL(/\/login\?next=%2Fposts%2Fabc%2Fedit$/);
});

test("수정 중 세션이 끝나면 저장할 때 로그인 화면으로 간다", async ({ page }) => {
  const { aPost } = seedManage();
  await openEditAsA(page, aPost);
  await titleInput(page).fill("고친 제목");
  deleteSessions(aEmail);

  await saveButton(page).click();
  await expect(page).toHaveURL(loginForEdit(aPost));
  expect(sql(`SELECT title FROM posts WHERE id = ${aPost};`).trim()).toBe(aTitle);
});

test("저장을 누르면 응답 전까지 저장 버튼이 꺼지고, 예상하지 못한 응답이면 다시 켜진다", async ({ page }) => {
  const { aPost } = seedManage();
  await openEditAsA(page, aPost);

  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/posts/${aPost}`, async (route) => {
    if (route.request().method() !== "PUT") {
      return route.continue();
    }
    await held;
    await route.fulfill({ status: 500, contentType: "application/json", body: '{"message":"x"}' });
  });

  await titleInput(page).fill("고친 제목");
  await saveButton(page).click();
  await expect(saveButton(page)).toBeDisabled();
  release();
  await expect(saveButton(page)).toBeEnabled();
  await expect(page).toHaveURL(editPath(aPost));
  await expect(titleInput(page)).toHaveValue("고친 제목");
  await expect(bodyInput(page)).toHaveValue(aBody);
  expect(sql(`SELECT title FROM posts WHERE id = ${aPost};`).trim()).toBe(aTitle);
});
