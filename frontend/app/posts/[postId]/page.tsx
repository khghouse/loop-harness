import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AccountSync } from "@/app/_components/account-sync";
import { RefetchChangedPost } from "@/app/_components/refetch-changed";
import { api } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";
import { getAccount } from "@/lib/me";
import { isSafePositiveInt, maxPostId } from "@/lib/params";

import { Comments } from "./comments";
import { PostActions } from "./post-actions";

export default function PostPage({ params }: PageProps<"/posts/[postId]">) {
  return (
    <>
      <Suspense>
        <PostDetail params={params} />
      </Suspense>
      <AccountSync />
    </>
  );
}

async function PostDetail({ params }: Pick<PageProps<"/posts/[postId]">, "params">) {
  const { postId } = await params;
  // 정수가 아닌 주소는 API를 부르지 않는다(plan.md 3절 "삭제된 게시글").
  if (!isSafePositiveInt(postId, maxPostId)) {
    notFound();
  }
  // 조회수가 오르므로 요청 하나에 한 번만 부른다. 쿠키를 실어 수정, 삭제 가능 여부를 받는다(post-manage plan.md 3절 "수정, 삭제 가능의 판정").
  const cookie = (await cookies()).toString();
  const { data, response } = await api.GET("/posts/{postId}", {
    // 2^53을 넘는 int64는 Number로 바꾸면 값이 바뀐다. 검사한 주소의 문자열을 그대로 넘긴다(경로에는 String()으로 들어간다).
    params: { path: { postId: postId as unknown as number } },
    headers: { cookie },
  });
  if (response.status === 404) {
    notFound();
  }
  if (!data) {
    throw new Error(`GET /posts/${postId} failed: ${response.status}`);
  }

  // 게시글을 읽은 뒤 쿠키를 실어 댓글을 읽는다(comments plan.md 3절 "상세 화면의 데이터"). 로그인 여부는 AccountSync와 함께 한 번만 읽는다.
  const [comments, { me }] = await Promise.all([
    api.GET("/posts/{postId}/comments", {
      params: { path: { postId: postId as unknown as number } },
      headers: { cookie },
    }),
    getAccount(),
  ]);
  // 그사이 게시글이 지워졌으면 찾을 수 없음 화면이다.
  if (comments.response.status === 404) {
    notFound();
  }
  if (!comments.data) {
    throw new Error(`GET /posts/${postId}/comments failed: ${comments.response.status}`);
  }

  return (
    <main className="mx-auto flex max-w-reading flex-col gap-4 px-10 pt-8 pb-14">
      <Link href="/" className="inline-flex h-9 items-center gap-1 self-start text-sm text-ink-muted no-underline hover:text-primary-hover">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        목록으로
      </Link>
      <article className="rounded-lg border border-line bg-surface px-10 py-8">
        <header className="flex items-start justify-between gap-6 border-b border-line pb-6">
          <div className="min-w-0">
            <h1 className="m-0 text-2xl font-bold break-words">{data.title}</h1>
            <p className="m-0 mt-2.5 text-sm text-ink-muted">
              {data.authorNickname}
              <span aria-hidden="true" className="mx-2 text-line-strong">|</span>
              <time dateTime={data.createdAt}>{formatDateTime(data.createdAt)}</time>
              <span aria-hidden="true" className="mx-2 text-line-strong">|</span>
              조회 {data.viewCount}
            </p>
          </div>
          <PostActions postId={postId} canEdit={data.canEdit} canDelete={data.canDelete} commentCount={comments.data.items.length} />
        </header>
        <div className="pt-7 pb-2 text-base break-words whitespace-pre-wrap">{data.body}</div>
        {data.updatedAt && (
          <p className="m-0 text-xs text-ink-muted">
            <span className="mr-2 inline-flex h-5.5 items-center rounded-sm border border-line bg-canvas px-2 font-bold">수정됨</span>
            <time dateTime={data.updatedAt}>{formatDateTime(data.updatedAt)}</time>
          </p>
        )}
      </article>
      {/* 이 화면에서 고치거나 지울 수 있는 글만 떠난 뒤에 바뀐다. */}
      {data.canDelete && <RefetchChangedPost postId={postId} post={{ title: data.title, body: data.body }} />}
      <Comments postId={postId} initialItems={comments.data.items} loggedIn={me !== null} />
    </main>
  );
}
