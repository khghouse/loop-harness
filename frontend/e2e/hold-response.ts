import type { Page } from "@playwright/test";

// 서버는 요청을 바로 처리하고 그 응답만 늦게 온다.
export async function holdResponse(page: Page, url: string) {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let handled = () => {};
  const processed = new Promise<void>((resolve) => {
    handled = resolve;
  });
  await page.route(url, async (route) => {
    const response = await route.fetch();
    handled();
    await gate;
    await route.fulfill({ response });
  });
  return { processed, release };
}
