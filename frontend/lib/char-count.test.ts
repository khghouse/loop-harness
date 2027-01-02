import { describe, expect, it } from "vitest";

import { countChars, formatCount, limitChars } from "./char-count";

describe("countChars", () => {
  it.each([
    ["", 0],
    ["abc", 3],
    ["가나다", 3],
    ["🏔a", 2],
    ["a\nb", 3],
  ])("%j는 코드 포인트 %i자다", (value, want) => {
    expect(countChars(value)).toBe(want);
  });
});

describe("limitChars", () => {
  it("최대 이하면 그대로 둔다", () => {
    expect(limitChars("가나다", 3)).toBe("가나다");
  });

  it("넘으면 앞에서부터 최대 코드 포인트만 남긴다", () => {
    expect(limitChars("가".repeat(51), 50)).toBe("가".repeat(50));
  });

  it("널 문자는 빼고 센다", () => {
    expect(limitChars("댓\0글", 3)).toBe("댓글");
    expect(limitChars("가\0나다", 3)).toBe("가나다");
  });

  it("이모지를 반으로 자르지 않는다", () => {
    expect(limitChars("🏔".repeat(51), 50)).toBe("🏔".repeat(50));
    expect(limitChars("a🏔", 1)).toBe("a");
  });
});

describe("formatCount", () => {
  it("천 단위 쉼표를 넣는다", () => {
    expect(formatCount(5000)).toBe("5,000");
    expect(formatCount(0)).toBe("0");
  });
});
