import type { Metadata } from "next";

import { PostForm } from "@/app/_components/post-form";

export const metadata: Metadata = {
  title: "글 작성",
};

// 방문자는 proxy.ts가 렌더링 전에 로그인 화면으로 보낸다(plan.md 3절 "방문자 차단").
export default function NewPostPage() {
  return (
    <main className="mx-auto flex max-w-reading flex-col gap-5 px-10 pt-8 pb-14">
      <h1 className="m-0 text-2xl font-bold">글 작성</h1>
      <PostForm submitLabel="등록" cancelHref="/" loginPath="/login?next=%2Fposts%2Fnew" />
    </main>
  );
}
