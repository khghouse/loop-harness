import { describe, expect, it } from "vitest";

import { formatDateTime, formatListDate } from "./format";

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
