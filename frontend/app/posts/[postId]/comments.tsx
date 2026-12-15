"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { browserApi } from "@/lib/api/client";
import type { components } from "@/lib/api/schema.gen";
import { countChars, formatCount, limitChars } from "@/lib/char-count";
import { formatDateTime } from "@/lib/format";
import { setCommentCount } from "@/lib/comment-counts";

type Comment = components["schemas"]["Comment"];

const maxComment = 500;

type Props = {
  postId: string;
  initialItems: Comment[];
  loggedIn: boolean;
};

// 상세의 댓글 영역(DetailMember.dc.html, DetailVisitor.dc.html의 <section aria-labelledby="c-title">).
// 처음 목록은 page.tsx가 읽어 넘기고, 등록 뒤에는 응답의 댓글 전체로 바꾼다(plan.md 3절 "응답에 댓글 전체").
export function Comments({ postId, initialItems, loggedIn }: Props) {
  const [items, setItems] = useState(initialItems);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  // 새로 들어와 서버가 새 목록을 주면 그 목록으로 바꾸고 입력을 비운다. 뒤로 가기로 돌아오면 같은 목록이라 떠나기 전 상태다.
  const [shownInitial, setShownInitial] = useState(initialItems);
  if (shownInitial !== initialItems) {
    setShownInitial(initialItems);
    setItems(initialItems);
    setBody("");
  }
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  const loginPath = `/login?next=${encodeURIComponent(`/posts/${postId}`)}`;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const { data, response } = await browserApi.POST("/posts/{postId}/comments", {
        params: { path: { postId: postId as unknown as number } },
        body: { body },
      });
      if (response.status === 201 && data) {
        setItems(data.items);
        setBody("");
        setCommentCount(Number(postId), data.items.length);
      } else if (response.status === 401) {
        // 작성 중인 댓글은 남기지 않는다(plan.md 3절 "작성 중 세션 만료"). 머리글(레이아웃)도 방문자로 다시 그린다.
        setBody("");
        router.push(loginPath);
        router.refresh();
      } else if (response.status === 400) {
        // 안내 문구 없이 입력창에 포커스만 옮긴다(plan.md 3절 "등록되지 않는 입력").
        inputRef.current?.focus();
      }
      // 그 밖의 응답은 입력을 그대로 둔다(plan.md 3절 "예상하지 못한 등록 응답").
    } catch {
      // 네트워크 오류도 입력을 그대로 둔다.
    }
    setPending(false);
  }

  return (
    <section aria-labelledby="c-title" className="rounded-lg border border-line bg-surface px-10 pt-7 pb-8">
      <h2 id="c-title" className="m-0 mb-1 text-lg font-bold">
        댓글 <span className="text-primary">{items.length}</span>
      </h2>
      {items.length > 0 && (
        <ol className="m-0 mb-5 list-none border-b border-line p-0">
          {items.map((c) => (
            <li key={c.id} className="grid grid-cols-comment items-start gap-4 border-t border-line py-4.5 first:border-t-0">
              <div>
                <p className="m-0 text-md font-bold break-words">{c.authorNickname}</p>
                <p className="m-0 mt-0.5 text-xs text-ink-muted">
                  <time dateTime={c.createdAt}>{formatDateTime(c.createdAt)}</time>
                </p>
              </div>
              <p className="m-0 text-md leading-reading break-words whitespace-pre-wrap">{c.body}</p>
              <div className="text-right">
                {c.canDelete && (
                  <button
                    type="button"
                    aria-label={`${c.authorNickname} 님의 댓글 삭제`}
                    className="h-9 cursor-pointer rounded-button border border-transparent bg-transparent px-2.5 text-sm font-medium text-danger"
                  >
                    삭제
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {loggedIn ? (
        <form noValidate onSubmit={handleSubmit} className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <label htmlFor="c-input" className="sr-only">
              댓글 입력
            </label>
            <textarea
              ref={inputRef}
              id="c-input"
              placeholder="댓글을 입력하세요"
              aria-describedby="c-count"
              value={body}
              onChange={(e) => setBody(limitChars(e.target.value, maxComment))}
              className="block h-24 w-full resize-y rounded-md border border-field bg-surface px-3.5 py-3 text-md leading-field text-ink placeholder:text-ink-subtle"
            />
            <p id="c-count" className="m-0 mt-1.5 text-right text-xs text-ink-muted">
              <span className="font-bold text-ink">{formatCount(countChars(body))}</span> / {formatCount(maxComment)}
            </p>
          </div>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-24 w-28 shrink-0 cursor-pointer items-center justify-center rounded-md border border-primary bg-primary px-5 text-md font-bold whitespace-nowrap text-surface hover:bg-primary-hover disabled:cursor-default"
          >
            등록
          </button>
        </form>
      ) : (
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <span id="c-login-label" className="sr-only">
              댓글 입력
            </span>
            <Link
              href={loginPath}
              aria-labelledby="c-login-label c-login-text"
              className="flex min-h-24 w-full items-start rounded-md border border-field bg-surface px-3.5 py-3 text-md text-ink-muted no-underline"
            >
              <span id="c-login-text">댓글을 쓰려면 로그인해 주세요. 누르면 로그인 화면으로 이동해요.</span>
            </Link>
          </div>
          <Link
            href={loginPath}
            className="inline-flex h-24 w-28 shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface px-5 text-md font-bold whitespace-nowrap text-ink no-underline"
          >
            등록
          </Link>
        </div>
      )}
    </section>
  );
}
