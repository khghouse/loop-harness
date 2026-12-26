import { describe, expect, it } from "vitest";

import { safeNextPath } from "./next-path";

describe("safeNextPath", () => {
  it.each(["/posts/1", "/?page=2"])("앱 안의 경로 %s는 그대로다", (next) => {
    expect(safeNextPath(next)).toBe(next);
  });

  it.each([
    ["없음", undefined],
    ["빈 문자열", ""],
    ["다른 사이트(//)", "//example.com"],
    ["사이트 이름이 빈 //", "//"],
    ["역슬래시", "/\\example.com"],
    ["절대 URL", "https://example.com"],
    ["로그인 화면", "/login"],
    ["로그인 화면과 쿼리", "/login?next=/"],
    ["가입 화면", "/signup"],
    ["탭", "/\t/example.com"],
    ["줄바꿈", "/\n/example.com"],
    // searchParams는 디코딩된 값을 준다: %09, %0A → 탭, 줄바꿈
    ["디코딩된 %09", decodeURIComponent("/%09/example.com")],
    ["디코딩된 %0A", decodeURIComponent("/%0A/example.com")],
  ])("%s는 목록(/)이다", (_, next) => {
    expect(safeNextPath(next)).toBe("/");
  });
});
