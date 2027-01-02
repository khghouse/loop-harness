import { type RefObject, useLayoutEffect, useRef } from "react";

// 이 컴포넌트가 지금 보이는지. Next.js는 떠난 화면을 Activity로 숨기는데, 숨겨지거나 없어지면 layout effect가 정리된다.
// 응답을 기다리다 떠났으면 늦게 온 응답으로 지금 보는 화면을 옮기지 않으려고 쓴다.
export function useShown(): RefObject<boolean> {
  const shown = useRef(false);
  useLayoutEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);
  return shown;
}
