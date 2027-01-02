"use client";

import { Fragment, useLayoutEffect, useRef, useState } from "react";

// Next.js는 떠난 화면을 Activity로 숨겨 상태를 남긴다. 숨겨질 때 key를 바꿔, 다시 열면 children이 처음 상태가 되게 한다.
// 떠난 뒤 온 응답이 바꾸는 상태도 버려진다.
export function ResetOnLeave({ children }: { children: React.ReactNode }) {
  const [visit, setVisit] = useState(0);
  const hidden = useRef(false);
  useLayoutEffect(() => {
    hidden.current = false;
    return () => {
      hidden.current = true;
      // 개발 모드의 StrictMode는 정리 함수를 부르고 바로 effect를 다시 돌린다. 이때 바꾸면 입력하던 내용이 지워진다.
      queueMicrotask(() => {
        if (hidden.current) {
          setVisit((v) => v + 1);
        }
      });
    };
  }, []);
  return <Fragment key={visit}>{children}</Fragment>;
}
