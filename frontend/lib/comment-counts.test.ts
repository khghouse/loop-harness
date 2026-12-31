import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { setCommentCount, useCommentCount, useListCommentCount } from "./comment-counts";

// 메모리 값은 테스트 사이에 남으므로 테스트마다 다른 게시글 번호를 쓴다.
const comments = (n: number) => Array.from({ length: n }, () => ({}));

describe("useCommentCount", () => {
  it("상세에서 알린 수가 없으면 서버 값, 있으면 그 수다", () => {
    const { result } = renderHook(() => useCommentCount(1, 2));
    expect(result.current).toBe(2);
    act(() => setCommentCount(1, comments(3)));
    expect(result.current).toBe(3);
    act(() => setCommentCount(2, comments(9)));
    expect(result.current).toBe(3);
  });
});

describe("useListCommentCount", () => {
  it("목록보다 나중에 본 상세의 수를 쓴다", () => {
    const row = { id: 11, commentCount: 2 };
    const { result } = renderHook(() => useListCommentCount(row));
    expect(result.current).toBe(2);
    act(() => setCommentCount(11, comments(3)));
    expect(result.current).toBe(3);
  });

  it("상세를 본 뒤 새로 받은 목록은 서버 값을 쓰고, 그 상세가 다시 보여도 그대로다", () => {
    const items = comments(3);
    act(() => setCommentCount(12, items));
    const row = { id: 12, commentCount: 5 };
    const { result } = renderHook(() => useListCommentCount(row));
    expect(result.current).toBe(5);
    act(() => setCommentCount(12, items));
    expect(result.current).toBe(5);
  });
});
