import { useSyncExternalStore } from "react";

// 상세에 보이는 게시글별 댓글 수. 등록, 삭제 뒤의 수를 포함한다(comments plan.md 3절 "목록의 댓글 수", post-manage 삭제 팝업).
// 뒤로, 앞으로 가기로 돌아온 목록은 Next.js가 떠나기 전 화면을 그대로 다시 보인다. 상세나 목록에서 router.refresh()를
// 부르면 숨겨 둔 상세까지 다시 불려 조회수가 오르므로(CB-D-015), 바뀐 수를 메모리에 두고 목록의 [n]이 이 값을 쓴다.
// 브라우저 저장소에는 두지 않는다. 새로고침하면 목록도 서버에서 새로 읽으므로 잃어도 된다.
const counts = new Map<number, number>();
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setCommentCount(postId: number, count: number) {
  counts.set(postId, count);
  notify();
}

// 목록을 서버에서 새로 그렸으면 그 값이 최신이므로 지운다.
export function clearCommentCounts() {
  if (counts.size > 0) {
    counts.clear();
    notify();
  }
}

// 상세에서 바꾼 수가 있으면 그 값, 없으면 서버가 준 값.
export function useCommentCount(postId: number, serverCount: number): number {
  return useSyncExternalStore(
    subscribe,
    () => counts.get(postId) ?? serverCount,
    () => serverCount,
  );
}
