"use client";

import { useListCommentCount } from "@/lib/comment-counts";

// 목록 행의 댓글 수 [n]. 0이면 보이지 않는다(CB-D-013). 상세에서 본 수가 더 나중이면 그 값을 쓴다(lib/comment-counts.ts).
export function CommentCount({ post }: { post: { id: number; commentCount: number } }) {
  const n = useListCommentCount(post);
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
