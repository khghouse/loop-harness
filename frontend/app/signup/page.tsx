import type { Metadata } from "next";

import { AccountSync } from "@/app/_components/account-sync";
import { ResetOnLeave } from "@/app/_components/reset-on-leave";

import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "회원가입",
};

// 로그인한 회원은 proxy.ts가 렌더링 전에 목록으로 보낸다(plan.md 3절 "로그인한 회원의 가입, 로그인").
export default function SignupPage() {
  return (
    <main className="flex justify-center px-10 pt-14 pb-18">
      <div className="w-110 rounded-lg border border-line bg-surface p-10">
        <h1 className="m-0 mb-7 text-2xl font-bold">회원가입</h1>
        {/* 비밀번호와 오류 안내를 남기지 않는다. */}
        <ResetOnLeave>
          <SignupForm />
        </ResetOnLeave>
      </div>
      <AccountSync />
    </main>
  );
}
