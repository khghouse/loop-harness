import type { Metadata } from "next";
import { Suspense } from "react";

import { AccountSync } from "@/app/_components/account-sync";
import { ResetOnLeave } from "@/app/_components/reset-on-leave";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "로그인",
};

// 로그인한 회원은 proxy.ts가 렌더링 전에 목록으로 보낸다(plan.md 3절 "로그인한 회원의 가입, 로그인").
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex justify-center px-10 pt-14 pb-18">
      <Suspense>
        <LoginCard searchParams={searchParams} />
      </Suspense>
      <AccountSync />
    </main>
  );
}

async function LoginCard({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next } = await searchParams;
  return (
    <div className="w-110 rounded-lg border border-line bg-surface p-10">
      <h1 className="m-0 mb-7 text-2xl font-bold">로그인</h1>
      {/* 비밀번호와 오류, 잠금 안내를 남기지 않는다(plan.md 3절 "로그인 잠금 화면"). */}
      <ResetOnLeave>
        <LoginForm next={typeof next === "string" ? next : undefined} />
      </ResetOnLeave>
    </div>
  );
}
