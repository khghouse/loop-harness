"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

import { startPostRefetch, useListOutdated, usePostOutdated } from "@/lib/late-changes";

// 받은 뒤에 바뀐 화면이면(lib/late-changes.ts) 보일 때 다시 받는다. 숨겨 둔 화면은 다시 보일 때 layout effect가 돌아 확인한다.
function useRefetch(data: object, outdated: boolean, postId?: string) {
  const router = useRouter();
  // 이 화면의 링크나 검색으로 이동하는 중인지. 그때 다시 받으면 Next.js가 그 이동을 버리므로, 돌아왔을 때 받는다.
  const leaving = useRef(false);
  useLayoutEffect(() => {
    leaving.current = false;
    // next/link와 next/form은 화면 안에서 이동할 때만 기본 동작을 막는다. 이동하지 않는 폼(댓글)에는 action이 없다.
    function onLeave(event: Event) {
      if (event.defaultPrevented && (event.target as Element).closest("a, form[action]")) {
        leaving.current = true;
      }
    }
    document.addEventListener("click", onLeave);
    document.addEventListener("submit", onLeave);
    return () => {
      document.removeEventListener("click", onLeave);
      document.removeEventListener("submit", onLeave);
    };
  }, [data]);
  useLayoutEffect(() => {
    if (outdated && !leaving.current) {
      if (postId !== undefined) {
        startPostRefetch(postId);
      }
      // 같은 주소로 옮기면 Next.js가 이 화면만 다시 받고 숨겨 둔 화면은 그대로 둔다.
      router.replace(window.location.pathname + window.location.search, { scroll: false });
    }
  }, [data, outdated, postId, router]);
}

export function RefetchChangedList({ items }: { items: readonly unknown[] }) {
  useRefetch(items, useListOutdated(items));
  return null;
}

// 지운 글이면 다시 받아 찾을 수 없는 게시글 화면을 보인다.
export function RefetchChangedPost({ postId, post }: { postId: string; post: { title: string; body: string } }) {
  useRefetch(post, usePostOutdated(postId, post), postId);
  return null;
}
