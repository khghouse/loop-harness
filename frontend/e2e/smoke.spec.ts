import { expect, test } from "@playwright/test";

// 세팅 확인용 스모크 테스트. 기능의 E2E는 기능 명세에서 더한다.
// 첫 화면의 내용(게시글 목록)은 post-list.spec.ts가 검증한다. 여기서는 첫 화면이 뜨는 것만 본다.

test("첫 화면이 뜬다", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page.locator("main")).toBeAttached();
});

test("/api 요청이 Go 서버로 넘어간다", async ({ request }) => {
  // 라우트가 없는 Go 서버는 net/http 기본 404 본문을 준다. Next.js의 404는 HTML이다.
  const res = await request.get("/api/__setup_smoke");
  expect(res.status()).toBe(404);
  expect(await res.text()).toBe("404 page not found\n");
});
