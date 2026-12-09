import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getMe } from "@/lib/me";

import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "회원가입",
};

export default function SignupPage() {
  return (
    <main className="flex justify-center px-10 pt-14 pb-18">
      <Suspense>
        <SignupCard />
      </Suspense>
    </main>
  );
}

// 로그인한 회원은 가입할 수 없으므로 목록으로 보낸다(plan.md 3절 "로그인한 회원의 가입, 로그인").
async function SignupCard() {
  if (await getMe()) {
    redirect("/");
  }
  return (
    <div className="w-110 rounded-lg border border-line bg-surface p-10">
      <h1 className="m-0 mb-7 text-2xl font-bold">회원가입</h1>
      <SignupForm />
    </div>
  );
}
