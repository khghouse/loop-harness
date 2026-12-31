import { describe, expect, it } from "vitest";

import { mergeItems } from "./merge-items";

const items = (...ids: number[]) => ids.map((id) => ({ id }));

describe("mergeItems", () => {
  it("그사이 바뀌지 않았으면 응답 그대로다", () => {
    expect(mergeItems(items(1, 2), items(1, 2), items(2, 3))).toEqual(items(2, 3));
  });

  it("그사이 지운 것은 응답에 있어도 뺀다", () => {
    expect(mergeItems(items(1, 2), items(2), items(1, 2, 3))).toEqual(items(2, 3));
  });

  it("그사이 생긴 것은 응답에 없어도 한 번만 남긴다", () => {
    expect(mergeItems(items(1, 2), items(1, 2, 3), items(2))).toEqual(items(2, 3));
    expect(mergeItems(items(1, 2), items(1, 2, 3), items(2, 3))).toEqual(items(2, 3));
  });
});
