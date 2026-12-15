import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { clearCommentCounts, setCommentCount, useCommentCount } from "./comment-counts";

afterEach(() => {
  clearCommentCounts();
});

describe("useCommentCount", () => {
  it("바꾼 수가 없으면 서버 값이다", () => {
    const { result } = renderHook(() => useCommentCount(1, 2));
    expect(result.current).toBe(2);
  });

  it("상세에서 바꾼 수를 쓰고, 지우면 서버 값으로 돌아간다", () => {
    const { result } = renderHook(() => useCommentCount(1, 2));
    act(() => setCommentCount(1, 3));
    expect(result.current).toBe(3);
    act(() => setCommentCount(2, 9));
    expect(result.current).toBe(3);
    act(() => clearCommentCounts());
    expect(result.current).toBe(2);
  });
});
