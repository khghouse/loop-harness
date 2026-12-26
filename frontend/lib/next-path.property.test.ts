import { array, assert, constantFrom, property } from "fast-check";
import { describe, it } from "vitest";

import { safeNextPath } from "./next-path";

const origin = "http://localhost:3000";

// 어떤 next를 받아도 앱 안의 경로를 돌려주고, 로그인이나 가입 화면으로 보내지 않는다.
function staysInApp(next: string): boolean {
  const url = new URL(safeNextPath(next), origin);
  return url.origin === origin && url.pathname !== "/login" && url.pathname !== "/signup";
}

// 주소 해석을 헷갈리게 하는 조각을 이어 붙인 경로. 예: "//example.com", "/\t/login"
const trickyPath = array(constantFrom("/", "\\", "\t", "\n", ".", "login", "signup", "example.com", "?", "#"), {
  maxLength: 6,
}).map((parts) => "/" + parts.join(""));

describe("safeNextPath 속성", () => {
  it("주소처럼 생긴 문자열", async () => {
    await assert(property(trickyPath, staysInApp), { numRuns: 1000 });
  });
});
