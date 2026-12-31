import { expect, type Page, test } from "@playwright/test";

import { logIn } from "./auth";
import {
  adminLogs,
  commentCount,
  deletedCommentCount,
  deletePost,
  deleteSessions,
  insertAdmin,
  insertComment,
  insertMember,
  insertPost,
  memberPassword,
  postDeleted,
  resetDb,
  sql,
  viewCount,
} from "./db";
import { waitForQuiet } from "./quiet";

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

test("작성자가 수정을 누르면 기존 제목과 내용이 채워진 수정 화면이 열린다", async ({ page }) => {
  const { aPost } = seedManage();
  await logIn(page, aEmail, aNickname);
  await openPost(page, aTitle);
  await waitForQuiet(page);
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
  await waitForQuiet(page);
  expect(viewCount(aPost)).toBe(views);
});

test("수정해 저장하면 상세에 바뀐 내용과 수정됨이 보인다", async ({ page }) => {
  const { aPost } = seedManage();
  await openEditAsA(page, aPost);
  await waitForQuiet(page);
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
  await waitForQuiet(page);
  expect(viewCount(aPost)).toBe(views + 1);

  // 뒤로 가면 수정 화면도, 수정 전 내용도 보이지 않고 조회수는 그대로다(CB-D-015).
  await page.goBack();
  await expect(page).not.toHaveURL(editPath(aPost));
  // Next.js가 떠난 화면을 Activity로 숨겨 DOM에 남기므로 보이는 요소만 본다.
  await expect(article(page).getByRole("heading", { level: 1, name: "북한산 둘레길 다시 쓴 후기" })).toBeVisible();
  await expect(titleInput(page).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText(aTitle, { exact: true }).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText("첫 줄", { exact: true }).filter({ visible: true })).toHaveCount(0);
  await waitForQuiet(page);
  expect(viewCount(aPost)).toBe(views + 1);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "북한산 둘레길 다시 쓴 후기" })).toBeVisible();
  await expect(page.getByRole("link", { name: aTitle, exact: true })).toHaveCount(0);
});

test("저장한 뒤 상세에서 다시 수정을 누르면 저장한 값이 채워진다", async ({ page }) => {
  const { aPost } = seedManage();
  await openEditAsA(page, aPost);
  await titleInput(page).fill("고친 제목");
  await bodyInput(page).fill("고친 본문");
  await saveButton(page).click();
  await expect(article(page).getByRole("heading", { level: 1, name: "고친 제목" })).toBeVisible();

  // 숨겨 둔 수정 화면이 저장 전 값을 들고 있으면 안 된다(plan.md 3절 "수정 화면", 코드 리뷰 1회차 B1).
  await clickEdit(page, aPost);
  await expect(titleInput(page).filter({ visible: true })).toHaveValue("고친 제목");
  await expect(bodyInput(page).filter({ visible: true })).toHaveValue("고친 본문");
  await expect(saveButton(page).filter({ visible: true })).toBeEnabled();
});

test("수정 화면을 주소로 연 뒤 저장하고 다시 수정을 누르면 처음부터 저장한 값이다", async ({ page }) => {
  const { aPost } = seedManage();
  await logIn(page, aEmail, aNickname);
  await page.goto(`/posts/${aPost}/edit`);
  // 하이드레이션 중에 입력하면 React가 onChange 없이 제어 입력값을 처음 값으로 되돌려 처음 제목이 저장된다.
  // 하이드레이션이 끝났음을 알릴 화면 변화가 없어 남은 요청(스크립트)이 끝나기를 기다린다.
  await waitForQuiet(page);
  await titleInput(page).fill("  저장값1  ");
  await saveButton(page).click();
  await expect(article(page).getByRole("heading", { level: 1, name: "저장값1" })).toBeVisible();
  await waitForQuiet(page);

  // Next.js가 숨겨 둔 수정 화면이 저장 전 값을 들고 있으면, 다시 열 때 잠깐 그 값이 보이고 그사이 입력이 덮인다(QA-D2).
  // 상세에서 제목 칸은 숨긴 수정 화면의 것뿐이다.
  await expect(titleInput(page)).toHaveValue("저장값1");
  await clickEdit(page, aPost);
  await expect(titleInput(page).filter({ visible: true })).toHaveValue("저장값1");
});

test("다른 창에서 원래 값으로 되돌린 글의 수정을 누르면 지금 저장된 값이 채워진다", async ({ page, context }) => {
  const { aPost } = seedManage();
  await openEditAsA(page, aPost);
  await titleInput(page).fill("고친 제목");
  await bodyInput(page).fill("고친 본문");
  await saveButton(page).click();
  await expect(article(page).getByRole("heading", { level: 1, name: "고친 제목" })).toBeVisible();

  const other = await context.newPage();
  await other.goto(`/posts/${aPost}/edit`);
  await waitForQuiet(other);
  await titleInput(other).fill(aTitle);
  await bodyInput(other).fill(aBody);
  await saveButton(other).click();
  await expect(article(other).getByRole("heading", { level: 1, name: aTitle })).toBeVisible();

  // 처음 창의 폼이 처음 받은 값과 서버가 새로 준 값이 같아도, 이 창이 저장한 값이 아니라 새로 준 값이어야 한다(qa/explore1.md 결함 1).
  await clickEdit(page, aPost);
  await expect(titleInput(page).filter({ visible: true })).toHaveValue(aTitle);
  await expect(bodyInput(page).filter({ visible: true })).toHaveValue(aBody);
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

// CB-US-8: A의 댓글 셋인 글, A의 댓글 없는 글, B의 글을 넣는다.
const noCommentTitle = "댓글 없는 메모";
const bTitle = "주말 산행 기록";
const deleteWithComments = "이 글에 달린 댓글 3개도 함께 삭제돼요. 삭제한 뒤에는 되돌릴 수 없어요.";
const deleteNoComments = "삭제한 뒤에는 되돌릴 수 없어요.";

function seedDelete() {
  const aId = insertMember(aEmail, aNickname);
  const bId = insertMember(bEmail, bNickname);
  const adminId = insertAdmin(adminEmail, adminNickname);
  const bPost = insertPost(bId, bTitle, "B의 본문");
  const noCommentPost = insertPost(aId, noCommentTitle, "메모 본문");
  const aPost = insertPost(aId, aTitle, aBody);
  insertComment(aPost, bId, "B의 댓글");
  insertComment(aPost, aId, "A의 댓글");
  insertComment(aPost, adminId, "관리자의 댓글");
  return { adminId, aPost, bPost, noCommentPost };
}

function postDialog(page: Page) {
  return page.getByRole("alertdialog", { name: "게시글을 삭제할까요?" });
}

function postConfirm(page: Page) {
  return postDialog(page).getByRole("button", { name: "삭제", exact: true });
}

function postCancel(page: Page) {
  return postDialog(page).getByRole("button", { name: "취소" });
}

function commentsSection(page: Page) {
  return page.getByRole("region", { name: /^댓글/ });
}

function listPath() {
  return /:\d+\/$/;
}

test("작성자가 삭제를 누르면 확인 팝업이 뜬다", async ({ page }) => {
  const { aPost } = seedDelete();
  await logIn(page, aEmail, aNickname);
  await openPost(page, aTitle);
  const banner = await page.getByRole("banner").getByRole("link").first().boundingBox();

  await deleteButton(page).click();
  await expect(postDialog(page)).toBeVisible();
  await expect(postDialog(page)).toHaveAccessibleDescription(deleteWithComments);
  await expect(postCancel(page)).toBeFocused();
  // 팝업이 화면 전체를 덮어 머리글을 누를 수 없다(CB-D-025).
  await page.mouse.click(banner!.x + banner!.width / 2, banner!.y + banner!.height / 2);
  await expect(postDialog(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/posts/${aPost}$`));

  await postCancel(page).click();
  await expect(postDialog(page)).toBeHidden();
  await expect(deleteButton(page)).toBeFocused();
  await deleteButton(page).click();
  await expect(postDialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(postDialog(page)).toBeHidden();
  await expect(deleteButton(page)).toBeFocused();
  expect(postDeleted(aPost)).toBe(false);

  // 팝업의 수는 상세의 "댓글 N"과 같다(plan.md 3절 "시안의 제안 문구").
  await commentsSection(page).getByLabel("댓글 입력").fill("새 댓글");
  await commentsSection(page).getByRole("button", { name: "등록" }).click();
  await expect(commentsSection(page).getByRole("heading", { name: "댓글 4" })).toBeVisible();
  await deleteButton(page).click();
  await expect(postDialog(page)).toHaveAccessibleDescription(deleteWithComments.replace("3개", "4개"));
  await postCancel(page).click();

  await commentsSection(page).getByRole("button", { name: `${aNickname} 님의 댓글 삭제` }).first().click();
  await page.getByRole("alertdialog", { name: "댓글을 삭제할까요?" }).getByRole("button", { name: "삭제", exact: true }).click();
  await expect(commentsSection(page).getByRole("heading", { name: "댓글 3" })).toBeVisible();
  await deleteButton(page).click();
  await expect(postDialog(page)).toHaveAccessibleDescription(deleteWithComments);
  await postCancel(page).click();

  await page.getByRole("link", { name: "목록으로" }).click();
  await openPost(page, noCommentTitle);
  await deleteButton(page).click();
  await expect(postDialog(page)).toHaveAccessibleDescription(deleteNoComments);
});

test("삭제를 확정하면 글과 댓글이 목록과 상세에서 바로 보이지 않는다", async ({ page }) => {
  const { aPost, bPost, noCommentPost } = seedDelete();
  await logIn(page, aEmail, aNickname);
  await openPost(page, noCommentTitle);
  await page.getByRole("link", { name: "목록으로" }).click();
  await openPost(page, aTitle);
  await waitForQuiet(page);
  expect(viewCount(noCommentPost)).toBe(1);

  await deleteButton(page).click();
  await postConfirm(page).click();
  await expect(page).toHaveURL(listPath());
  await expect(page.getByRole("link", { name: bTitle })).toBeVisible();
  await expect(page.getByRole("link", { name: aTitle }).filter({ visible: true })).toHaveCount(0);

  // 뒤로 가면 삭제 전에 보던 목록이고, 거기에도 지운 글이 없다(plan.md 3절 "삭제 뒤 남은 화면").
  await page.goBack();
  await expect(page).toHaveURL(listPath());
  await expect(page.getByRole("link", { name: noCommentTitle }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: aTitle }).filter({ visible: true })).toHaveCount(0);
  await waitForQuiet(page);
  expect(viewCount(noCommentPost)).toBe(1);
  expect(viewCount(bPost)).toBe(0);

  expect(postDeleted(aPost)).toBe(true);
  expect(commentCount(aPost)).toBe(0);
  expect(deletedCommentCount(aPost)).toBe(3);
  expect(adminLogs()).toEqual([]);

  await page.goto(`/posts/${aPost}`);
  await expect(page.getByRole("status").getByRole("heading", { name: "게시글을 찾을 수 없어요" })).toBeVisible();
});

test("관리자는 남의 글을 삭제할 수 있고 운영 로그가 남는다", async ({ page }) => {
  const { adminId, bPost } = seedDelete();
  await logIn(page, adminEmail, adminNickname);
  await openPost(page, bTitle);
  await expect(editLink(page)).toHaveCount(0);
  await expect(deleteButton(page)).toBeVisible();

  await deleteButton(page).click();
  await postConfirm(page).click();
  await expect(page).toHaveURL(listPath());
  await expect(page.getByRole("link", { name: aTitle })).toBeVisible();
  await expect(page.getByRole("link", { name: bTitle }).filter({ visible: true })).toHaveCount(0);
  expect(postDeleted(bPost)).toBe(true);
  expect(adminLogs()).toEqual([{ adminId, action: "delete_post", postId: bPost }]);
});

test("팝업을 연 사이 글이 지워졌으면 목록으로 가고, 세션이 만료됐으면 로그인 화면으로 간다", async ({ page }) => {
  const { aPost, noCommentPost } = seedDelete();
  await logIn(page, aEmail, aNickname);
  await openPost(page, noCommentTitle);
  await deleteButton(page).click();
  deletePost(noCommentPost);
  await postConfirm(page).click();
  await expect(page).toHaveURL(listPath());
  await expect(page.getByRole("link", { name: noCommentTitle }).filter({ visible: true })).toHaveCount(0);

  await openPost(page, aTitle);
  await deleteButton(page).click();
  deleteSessions(aEmail);
  await postConfirm(page).click();
  await expect(page).toHaveURL(new RegExp(`/login\\?next=%2Fposts%2F${aPost}$`));
  expect(postDeleted(aPost)).toBe(false);
  // 숨은 상세의 팝업이 로그인 화면을 막지 않는다(QA-D1).
  await page.getByLabel("이메일").fill(aEmail);
  await page.getByLabel("비밀번호").fill(memberPassword);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(new RegExp(`/posts/${aPost}$`));
});

test("확정하는 동안 팝업 버튼이 꺼지고, 예상하지 못한 응답이면 팝업이 닫히고 상세가 그대로다", async ({ page }) => {
  const { aPost } = seedDelete();
  await logIn(page, aEmail, aNickname);
  await openPost(page, aTitle);
  const deleteRoute = `**/api/posts/${aPost}`;

  await page.route(deleteRoute, (route) =>
    route.request().method() === "DELETE" ? route.fulfill({ status: 500, json: { message: "서버 오류" } }) : route.continue(),
  );
  await deleteButton(page).click();
  await postConfirm(page).click();
  await expect(postDialog(page)).toBeHidden();
  await expect(deleteButton(page)).toBeFocused();
  await expect(article(page).getByRole("heading", { level: 1, name: aTitle })).toBeVisible();
  expect(postDeleted(aPost)).toBe(false);
  await page.unroute(deleteRoute);

  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(deleteRoute, async (route) => {
    await gate;
    await route.continue();
  });
  await deleteButton(page).click();
  await postConfirm(page).click();
  await expect(postConfirm(page)).toBeDisabled();
  await expect(postCancel(page)).toBeDisabled();
  release();
  await expect(page).toHaveURL(listPath());
  expect(postDeleted(aPost)).toBe(true);
});

// 댓글 팝업과 같은 컴포넌트다. 응답을 기다리다 떠나는 경우는 comments.spec.ts에 있다.
test("삭제 팝업을 연 채 뒤로 갔다가 앞으로 오면 팝업이 닫혀 있고 다시 열 수 있다", async ({ page }) => {
  const { aPost } = seedDelete();
  await logIn(page, aEmail, aNickname);
  await openPost(page, aTitle);

  await deleteButton(page).click();
  await expect(postDialog(page)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("link", { name: aTitle })).toBeVisible();
  await page.goForward();
  await expect(deleteButton(page)).toBeVisible();
  await expect(postDialog(page)).toBeHidden();

  await deleteButton(page).click();
  await expect(postCancel(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(postDialog(page)).toBeHidden();
  expect(postDeleted(aPost)).toBe(false);
});
