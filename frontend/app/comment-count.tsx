"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect } from "react";

import { clearCommentCounts, useCommentCount } from "@/lib/comment-counts";

// 목록 행의 댓글 수 [n]. 0이면 보이지 않는다(CB-D-013). 상세에서 바꾼 수가 있으면 그 값을 쓴다(lib/comment-counts.ts).
export function CommentCount({ postId, count }: { postId: number; count: number }) {
  const n = useCommentCount(postId, count);
  if (n === 0) {
    return null;
  }
  return (
    <>
      <span aria-hidden="true" className="shrink-0 text-sm font-bold text-primary">
        [{n}]
      </span>
      <span className="sr-only">댓글 {n}개</span>
    </>
  );
}

let shownBfcacheId: string | undefined;

// 목록을 push, replace로 새로 그리면 bfcacheId가 바뀐다. 그때는 서버 값이 최신이라 상세에서 바꾼 수를 지운다.
// 뒤로, 앞으로 가기로 다시 보일 때는 같은 값이라 지우지 않는다.
// shortcut: 쿼리만 바뀌는 이동(페이지 번호)은 bfcacheId가 그대로라 지우지 않는다. 그사이 남이 단 댓글 수가 그 행에만 늦게 보일 수 있다. 문제가 되면 목록 응답마다 서버가 만든 표식으로 비교한다.
export function CommentCountReset() {
  const { bfcacheId } = useRouter();
  useLayoutEffect(() => {
    if (shownBfcacheId !== bfcacheId) {
      shownBfcacheId = bfcacheId;
      clearCommentCounts();
    }
  }, [bfcacheId]);
  return null;
}
