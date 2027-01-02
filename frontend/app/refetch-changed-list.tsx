"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

import { useListChanges } from "@/lib/list-changes";

// 받은 뒤에 바뀐 목록이 보이면 다시 받는다(lib/list-changes.ts). 숨겨 둔 목록은 다시 보일 때 layout effect가 돌아 확인한다.
// items는 서버 응답마다 새 객체라, 새로 받은 목록인지 객체로 구분한다.
export function RefetchChangedList({ items }: { items: readonly unknown[] }) {
  const changes = useListChanges();
  const received = useRef({ items, changes });
  const router = useRouter();
  useLayoutEffect(() => {
    if (received.current.items !== items) {
      received.current = { items, changes };
    } else if (received.current.changes !== changes) {
      received.current.changes = changes;
      // 같은 주소로 옮기면 Next.js가 이 화면만 다시 받고 숨겨 둔 상세는 그대로 둔다.
      router.replace(window.location.pathname + window.location.search, { scroll: false });
    }
  }, [items, changes, router]);
  return null;
}
