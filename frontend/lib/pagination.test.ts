import { describe, expect, it } from "vitest";

import { pageGroup } from "./pagination";

describe("pageGroup", () => {
  it.each([
    // [current, totalPages, 기대값]
    [1, 3, { pages: [1, 2, 3], current: 1, prev: null, next: null }],
    [1, 6, { pages: [1, 2, 3, 4, 5], current: 1, prev: null, next: 6 }],
    [6, 6, { pages: [6], current: 6, prev: 1, next: null }],
    [7, 12, { pages: [6, 7, 8, 9, 10], current: 7, prev: 1, next: 11 }],
    // 마지막 페이지를 넘으면 마지막 페이지의 묶음, 현재 페이지와 이전, 다음 없음
    [10, 3, { pages: [1, 2, 3], current: null, prev: null, next: null }],
    [100, 6, { pages: [6], current: null, prev: null, next: null }],
    [1, 0, { pages: [], current: null, prev: null, next: null }],
  ])("pageGroup(%i, %i)", (current, totalPages, want) => {
    expect(pageGroup(current, totalPages)).toEqual(want);
  });
});
