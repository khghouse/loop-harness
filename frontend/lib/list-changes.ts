import { useSyncExternalStore } from "react";

// 떠난 뒤에 온 응답(등록, 저장, 삭제, 로그인 등)으로 목록이 예전 것이 된 횟수. 목록은 이 값이 바뀌면 다시 받는다(app/refetch-changed-list.tsx).
// 떠나지 않았으면 이동하면서 router.refresh()를 부르므로 쓰지 않는다. 떠난 뒤의 refresh는 보고 있는 상세와 숨겨 둔 상세를
// 다시 불러 조회수를 올린다(CB-D-015).
let changes = 0;
const listeners = new Set<() => void>();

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

export function useListChanges(): number {
  return useSyncExternalStore(
    subscribe,
    () => changes,
    () => 0,
  );
}
