"use client";

import Link from "next/link";
import { useLayoutEffect, useSyncExternalStore } from "react";

import { LoginLink } from "@/app/login-link";
import type { Account } from "@/lib/me";

// 머리글은 레이아웃이라 링크로 옮길 때 서버가 다시 그리지 않는다. 화면이 새로 읽은 로그인 상태를 여기 두고 머리글이 쓴다.
// router.refresh()로 레이아웃을 다시 받으면 숨겨 둔 상세까지 다시 불려 조회수가 오른다(CB-D-015).
let latest: Account | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// 뒤로 가기로 다시 보인 화면의 예전 값은 버린다.
export function SetAccount({ account }: { account: Account }) {
  useLayoutEffect(() => {
    if (!latest || account.readAt > latest.readAt) {
      latest = account;
      listeners.forEach((listener) => listener());
    }
  }, [account]);
  return null;
}

const buttonClass =
  "inline-flex h-10 items-center justify-center rounded-md border px-4 text-sm font-bold whitespace-nowrap no-underline";

// 로그인했으면 닉네임(ListMember.dc.html), 아니면 로그인과 회원가입 링크(Main.dc.html)를 보인다. 레이아웃과 화면이 읽은 값 중 나중 것을 쓴다.
export function AccountView({ account }: { account: Account }) {
  const { me } = useSyncExternalStore(
    subscribe,
    () => (latest && latest.readAt > account.readAt ? latest : account),
    () => account,
  );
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
