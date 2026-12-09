import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getMe } from "@/lib/me";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "로그인",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex justify-center px-10 pt-14 pb-18">
      <Suspense>
        <LoginCard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// 로그인한 회원은 다시 로그인할 수 없으므로 목록으로 보낸다(plan.md 3절 "로그인한 회원의 가입, 로그인").
async function LoginCard({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  if (await getMe()) {
    redirect("/");
  }
  const { next } = await searchParams;
  return (
    <div className="w-110 rounded-lg border border-line bg-surface p-10">
      <h1 className="m-0 mb-7 text-2xl font-bold">로그인</h1>
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </div>
  );
}
