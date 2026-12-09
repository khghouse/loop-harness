import { describe, expect, it } from "vitest";

import { formatDateTime, formatListDate, formatRemaining, formatTime } from "./format";

describe("formatListDate", () => {
  it("한국 시간 MM.DD로 보인다", () => {
    expect(formatListDate("2026-11-30T03:00:00Z")).toBe("11.30");
  });

  it("UTC 15:00 이후는 한국 날짜로 다음 날이다", () => {
    expect(formatListDate("2026-11-30T15:00:00Z")).toBe("12.01");
  });
});

describe("formatDateTime", () => {
  it("한국 시간 YYYY.MM.DD HH:mm로 보인다", () => {
    expect(formatDateTime("2026-11-25T05:20:00Z")).toBe("2026.11.25 14:20");
  });

  it("UTC 15:00 이후는 한국 날짜로 다음 날이다", () => {
    expect(formatDateTime("2026-12-31T15:05:00Z")).toBe("2027.01.01 00:05");
  });
});

describe("formatTime", () => {
  it("잠금 해제 시각을 한국 시간 HH:mm로 보인다", () => {
    expect(formatTime("2026-12-09T06:42:30Z")).toBe("15:42");
  });
});

describe("formatRemaining", () => {
  it.each([
    [552_000, "9분 12초"],
    [5_000, "0분 5초"],
    [4_500, "0분 5초"], // 초 미만은 올린다. 0이 되기 전까지 잠겨 있다
    [0, "0분 0초"],
    [-1_000, "0분 0초"],
  ])("%d밀리초는 %s다", (ms, want) => {
    expect(formatRemaining(ms)).toBe(want);
  });
});
