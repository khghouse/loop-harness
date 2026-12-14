import { expect, type Page } from "@playwright/test";

import { memberPassword } from "./db";

// insertMember로 넣은 회원으로 로그인 화면에서 로그인하고, 머리글에 닉네임이 보일 때까지 기다린다.
export async function logIn(page: Page, email: string, nickname: string) {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(memberPassword);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page.getByRole("banner")).toContainText(`${nickname} 님`);
}
