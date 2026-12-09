import Link from "next/link";

import { getMe } from "@/lib/me";

import { LoginLink } from "./login-link";

const buttonClass =
  "inline-flex h-10 items-center justify-center rounded-md border px-4 text-sm font-bold whitespace-nowrap no-underline";

// 머리글 오른쪽. 로그인했으면 닉네임(ListMember.dc.html), 아니면 로그인과 회원가입 링크(Main.dc.html)를 보인다.
export async function HeaderAccount() {
  const me = await getMe();
  if (me) {
    return (
      <span className="inline-flex items-center gap-2 text-sm text-ink">
        <strong className="font-bold">{me.nickname}</strong> 님
      </span>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <LoginLink className={`${buttonClass} border-line-strong bg-surface text-ink hover:text-ink`} />
      <Link href="/signup" className={`${buttonClass} border-primary bg-primary text-surface hover:bg-primary-hover hover:text-surface`}>
        회원가입
      </Link>
    </div>
  );
}
