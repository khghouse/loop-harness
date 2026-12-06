import { describe, expect, it } from "vitest";

import { isSafePositiveInt, maxPostId, parsePage } from "./params";

describe("parsePage", () => {
  it.each([
    ["3", 3],
    ["2147483647", 2147483647],
    [undefined, 1],
    ["abc", 1],
    ["0", 1],
    ["-1", 1],
    ["2.5", 1],
    ["03", 1],
    ["2147483648", 1],
    ["99999999999", 1],
  ])("parsePage(%s) = %i", (value, want) => {
    expect(parsePage(value)).toBe(want);
  });

  it("값이 여러 개면 1이다", () => {
    expect(parsePage(["2", "3"])).toBe(1);
  });
});

describe("isSafePositiveInt", () => {
  it.each([
    ["45", true],
    ["9223372036854775807", true],
    ["9223372036854775808", false],
    ["99999999999999999999", false],
    ["abc", false],
    ["1.5", false],
    ["0", false],
  ])("isSafePositiveInt(%s, maxPostId) = %s", (value, want) => {
    expect(isSafePositiveInt(value, maxPostId)).toBe(want);
  });
});
