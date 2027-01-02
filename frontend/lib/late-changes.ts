import { useSyncExternalStore } from "react";

// 응답을 기다리다 떠난 뒤에 온 결과. 그 전에 받아 둔 목록과 상세가 보이면 그 화면만 다시 받는다(app/_components/refetch-changed.tsx).
// 떠나지 않았으면 이동하면서 router.refresh()를 부르므로 쓰지 않는다. 떠난 뒤의 refresh는 보고 있는 상세와 숨겨 둔 상세를
// 모두 다시 불러 조회수를 올린다(CB-D-015).
type Saved = { title: string; body: string };

let changes = 0;
// 저장한 값. null이면 지운 글이다.
const posts = new Map<string, { saved: Saved | null; at: number }>();
// 서버 응답을 처음 본 때의 changes. 응답마다 객체가 새로 만들어지고 다시 보인 화면은 전의 객체를 그대로 쓴다(lib/comment-counts.ts).
const seen = new WeakMap<object, number>();
const listeners = new Set<() => void>();

function seenAt(data: object): number {
  const at = seen.get(data) ?? changes;
  seen.set(data, at);
  return at;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function markListsChanged() {
  changes += 1;
  listeners.forEach((listener) => listener());
}

// 글이 바뀌면 목록도 바뀐다.
export function markPostChanged(postId: string, saved: Saved | null) {
  posts.set(postId, { saved, at: changes + 1 });
  markListsChanged();
}

// 보고 있는 상세를 다시 받는 중인 글. 새로 들어온 것과 구분해 쓰던 댓글을 남긴다(app/posts/[postId]/comments.tsx).
const refetching = new Set<string>();

export function startPostRefetch(postId: string) {
  refetching.add(postId);
}

export function isPostRefetching(postId: string): boolean {
  return refetching.has(postId);
}

export function endPostRefetch(postId: string) {
  refetching.delete(postId);
}

export function useListOutdated(items: readonly unknown[]): boolean {
  return useSyncExternalStore(
    subscribe,
    () => seenAt(items) < changes,
    () => false,
  );
}

// 저장한 값이 이미 보이는 상세는 다시 받지 않는다. 상세 API는 저장 뒤 한 번만 부른다(post-manage plan.md 3절 "저장 성공").
export function usePostOutdated(postId: string, post: Saved): boolean {
  return useSyncExternalStore(
    subscribe,
    () => {
      const at = seenAt(post);
      const changed = posts.get(postId);
      if (!changed || at >= changed.at) {
        return false;
      }
      return changed.saved === null || changed.saved.title !== post.title || changed.saved.body !== post.body;
    },
    () => false,
  );
}
