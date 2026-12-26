import { errors, type Page } from "@playwright/test";

// 지금부터 0.5초 동안 새 요청이 없을 때까지 기다린다. 두 번째 요청이 "없음"처럼 기다릴 화면 변화가 없을 때만 쓴다.
// networkidle은 한 번 도달하면 새 문서를 열 때까지 그대로라, 화면 안에서 이동한 뒤에는 기다리지 않는다.
export async function waitForQuiet(page: Page) {
  // 이미 떠난 요청은 waitForRequest에 잡히지 않으므로 먼저 응답을 기다린다.
  await Promise.all((await page.requests()).map((request) => request.response()));
  for (;;) {
    const request = await page.waitForRequest(() => true, { timeout: 500 }).catch((error: unknown) => {
      if (error instanceof errors.TimeoutError) {
        return null;
      }
      throw error;
    });
    if (!request) {
      return;
    }
    await request.response();
  }
}
