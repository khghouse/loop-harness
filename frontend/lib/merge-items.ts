// 응답에 댓글 전체를 담으므로(comments plan.md 3절 "응답에 댓글 전체"), 요청이 겹치면 늦게 온 응답이 그사이의 등록, 삭제를 되돌린다.
// base는 요청을 보낼 때의 목록, now는 지금 목록이다. 그사이 빠진 것은 응답에서도 빼고, 그사이 생긴 것은 뒤에 남긴다.
export function mergeItems<T extends { id: number }>(base: T[], now: T[], received: T[]): T[] {
  const ids = (items: T[]) => new Set(items.map((item) => item.id));
  const baseIds = ids(base);
  const nowIds = ids(now);
  const receivedIds = ids(received);
  return [
    ...received.filter(({ id }) => nowIds.has(id) || !baseIds.has(id)),
    ...now.filter(({ id }) => !baseIds.has(id) && !receivedIds.has(id)),
  ];
}
