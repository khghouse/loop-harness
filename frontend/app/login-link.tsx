"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

// 머리글의 "로그인" 링크. 지금 화면의 경로와 쿼리를 next에 담는다. 로그인, 가입 화면에서는 담지 않는다(plan.md 3절 "로그인 뒤 돌아가기").
export function LoginLink({ className }: { className: string }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const href =
    pathname === "/login" || pathname === "/signup"
      ? "/login"
      : `/login?next=${encodeURIComponent(query ? `${pathname}?${query}` : pathname)}`;
  return (
    <Link href={href} className={className}>
      로그인
    </Link>
  );
}
