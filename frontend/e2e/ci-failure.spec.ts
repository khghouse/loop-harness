import { expect, test } from "@playwright/test";

// 임시: CI 실패 경로와 playwright-report artifact 확인용. 바로 되돌린다.
test("CI 실패 경로 확인", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("일부러 틀린 제목");
});
