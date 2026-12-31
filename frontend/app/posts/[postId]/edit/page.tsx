import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { AccountSync } from "@/app/_components/account-sync";
import { PostForm } from "@/app/_components/post-form";
import { api } from "@/lib/api/client";
import { isSafePositiveInt, maxPostId } from "@/lib/params";

export const metadata: Metadata = {
  title: "글 수정",
};

// 글 수정 화면(WriteEdit.dc.html). 방문자는 proxy.ts가 렌더링 전에 로그인 화면으로 보낸다(plan.md 3절 "방문자 차단").
export default function EditPostPage({ params }: PageProps<"/posts/[postId]/edit">) {
  return (
    <main className="mx-auto flex max-w-reading flex-col gap-5 px-10 pt-8 pb-14">
      <h1 className="m-0 text-2xl font-bold">글 수정</h1>
      <Suspense>
        <EditForm params={params} />
      </Suspense>
      <AccountSync />
    </main>
  );
}

async function EditForm({ params }: Pick<PageProps<"/posts/[postId]/edit">, "params">) {
  const { postId } = await params;
  // 남의 글, 없거나 삭제된 글, 정수가 아닌 주소는 찾을 수 없는 게시글 화면이다(plan.md 3절 "수정 화면을 열 수 없는 경우").
  if (!isSafePositiveInt(postId, maxPostId)) {
    notFound();
  }
  const loginPath = `/login?next=${encodeURIComponent(`/posts/${postId}/edit`)}`;
  // 조회수를 올리지 않는 작성자 전용 읽기다(plan.md 3절 "수정용 읽기를 따로 두는 이유").
  const { data, response } = await api.GET("/posts/{postId}/edit", {
    params: { path: { postId: postId as unknown as number } },
    headers: { cookie: (await cookies()).toString() },
  });
  if (response.status === 401) {
    // proxy가 확인한 뒤 그사이 세션이 끝났다.
    redirect(loginPath);
  }
  if (response.status === 403 || response.status === 404) {
    notFound();
  }
  if (!data) {
    throw new Error(`GET /posts/${postId}/edit failed: ${response.status}`);
  }
  return (
    <PostForm
      postId={postId}
      initial={{ title: data.title, body: data.body }}
      submitLabel="저장"
      cancelHref={`/posts/${postId}`}
      loginPath={loginPath}
    />
  );
}
