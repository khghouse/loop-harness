import { useSyncExternalStore } from "react";

// 상세에 보이는 게시글별 댓글 수. 등록, 삭제 뒤의 수를 포함한다(comments plan.md 3절 "목록의 댓글 수", post-manage 삭제 팝업).
// 뒤로, 앞으로 가기로 돌아온 목록은 Next.js가 떠나기 전 화면을 그대로 다시 보인다. 상세나 목록에서 router.refresh()를
// 부르면 숨겨 둔 상세까지 다시 불려 조회수가 오르므로(CB-D-015), 바뀐 수를 메모리에 두고 목록의 [n]이 이 값을 쓴다.
// 브라우저 저장소에는 두지 않는다. 새로고침하면 목록도 서버에서 새로 읽으므로 잃어도 된다.
const counts = new Map<number, { count: number; order: number }>();
const listeners = new Set<() => void>();

// 응답을 처음 본 차례. 서버 응답마다 객체가 새로 만들어지고 다시 보인 화면은 전의 객체를 그대로 쓰므로, 객체로 어느 응답이 나중인지 안다.
const orders = new WeakMap<object, number>();
let lastOrder = 0;

function orderOf(data: object): number {
  let order = orders.get(data);
  if (order === undefined) {
    order = ++lastOrder;
    orders.set(data, order);
  }
  return order;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setCommentCount(postId: number, items: readonly unknown[]) {
  counts.set(postId, { count: items.length, order: orderOf(items) });
  listeners.forEach((listener) => listener());
}

// 상세의 삭제 팝업이 쓴다. 상세에 보이는 수가 있으면 그 값, 없으면 서버가 준 값.
export function useCommentCount(postId: number, serverCount: number): number {
  return useSyncExternalStore(
    subscribe,
    () => counts.get(postId)?.count ?? serverCount,
    () => serverCount,
  );
}

// 목록의 [n]이 쓴다. 상세에서 본 수와 목록 응답의 수 가운데 나중에 받은 것.
export function useListCommentCount(post: { id: number; commentCount: number }): number {
  return useSyncExternalStore(
    subscribe,
    () => {
      const listOrder = orderOf(post);
      const shown = counts.get(post.id);
      return shown && shown.order > listOrder ? shown.count : post.commentCount;
    },
    () => post.commentCount,
  );
}
