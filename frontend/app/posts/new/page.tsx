import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { AccountSync } from "@/app/_components/account-sync";
import { PostForm } from "@/app/_components/post-form";

export const metadata: Metadata = {
  title: "글 작성",
};

// 방문자는 proxy.ts가 렌더링 전에 로그인 화면으로 보낸다(plan.md 3절 "방문자 차단").
export default function NewPostPage() {
  return (
    <main className="mx-auto flex max-w-reading flex-col gap-5 px-10 pt-8 pb-14">
      <h1 className="m-0 text-2xl font-bold">글 작성</h1>
      <Suspense>
        <NewPostForm />
      </Suspense>
      <AccountSync />
    </main>
  );
}

// 정적 화면이면 브라우저가 미리 받아 둔 것을 5분 동안 요청 없이 보여, 그사이 세션이 끝나도 proxy가 확인하지 못한다.
// 요청 시점에 그리게 해 링크로 열 때마다 proxy를 거치게 한다(뒤로 가기와 앞으로 가기는 이전 화면의 복원이라 거치지 않는다).
async function NewPostForm() {
  await connection();
  return <PostForm submitLabel="등록" cancelHref="/" loginPath="/login?next=%2Fposts%2Fnew" />;
}
