"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { browserApi } from "@/lib/api/client";
import type { components } from "@/lib/api/schema.gen";
import { countChars, formatCount, limitChars } from "@/lib/char-count";
import { formatDateTime } from "@/lib/format";
import { setCommentCount } from "@/lib/comment-counts";
import { endPostRefetch, isPostRefetching, markListsChanged } from "@/lib/late-changes";
import { mergeItems } from "@/lib/merge-items";
import { useShown } from "@/lib/use-shown";

type Comment = components["schemas"]["Comment"];

const maxComment = 500;

type Props = {
  postId: string;
  initialItems: Comment[];
  loggedIn: boolean;
};

// 상세의 댓글 영역(DetailMember.dc.html, DetailVisitor.dc.html의 <section aria-labelledby="c-title">).
// 처음 목록은 page.tsx가 읽어 넘기고, 등록과 삭제 뒤에는 응답의 댓글 전체로 바꾼다(plan.md 3절 "응답에 댓글 전체", lib/merge-items.ts).
export function Comments({ postId, initialItems, loggedIn }: Props) {
  const [items, setItems] = useState(initialItems);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  // 새로 들어와 서버가 새 목록을 주면 그 목록으로 바꾸고 입력을 비운다. 뒤로 가기로 돌아오면 같은 목록이라 떠나기 전 상태다.
  const [shownInitial, setShownInitial] = useState(initialItems);
  if (shownInitial !== initialItems) {
    setShownInitial(initialItems);
    setItems(initialItems);
    // 떠난 뒤에 저장한 글이라 보고 있는 이 화면을 다시 받은 것이면 쓰던 댓글을 남긴다(post-manage plan.md 3절 "응답을 기다리다 떠날 때").
    if (!isPostRefetching(postId)) {
      setBody("");
    }
  }
  // 다시 받았거나 받기 전에 떠났으면 끝난 것이다.
  useLayoutEffect(() => () => endPostRefetch(postId), [postId, initialItems]);
  // 지금 보이는 댓글 수를 목록의 [n]과 게시글 삭제 팝업이 읽게 알린다(lib/comment-counts.ts, post-manage plan.md 3절 "시안의 제안 문구").
  // Activity로 숨겼다가 다시 보일 때도 layout effect가 다시 돌아, 보이는 상세의 수가 된다.
  useLayoutEffect(() => {
    setCommentCount(Number(postId), items);
  }, [postId, items]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // 삭제 팝업을 연 댓글과 누른 삭제 버튼(닫으면 포커스를 돌려준다).
  const [target, setTarget] = useState<{ id: number; button: HTMLButtonElement } | null>(null);
  const [deleting, setDeleting] = useState(false);
  // 지운 댓글. 늦게 온 등록 응답에 들어 있어도 다시 보이지 않게 한다.
  const deletedIds = useRef(new Set<number>());
  const router = useRouter();
  const shown = useShown();
  const loginPath = `/login?next=${encodeURIComponent(`/posts/${postId}`)}`;

  // 세션 만료(401)이면 로그인 화면으로 간다. refresh가 숨겨 둔 상세를 버려 뒤로 가면 상세 API가 다시 불리므로(조회수 +1, CB-D-015),
  // 상세의 기록을 로그인 화면으로 바꿔(replace) 뒤로 가기가 상세 앞 화면으로 가게 한다.
  // 응답을 기다리다 떠났으면 지금 보는 화면을 옮기지 않는다.
  function goToLogin() {
    if (!shown.current) {
      markListsChanged();
      return;
    }
    router.replace(loginPath);
    router.refresh();
  }

  // 떠난 사이 바뀐 댓글 수는 숨은 이 화면이 알리지 못하므로(위 setCommentCount) 목록을 다시 받게 한다.
  function markCountChanged() {
    if (!shown.current) {
      markListsChanged();
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const { data, response } = await browserApi.POST("/posts/{postId}/comments", {
        params: { path: { postId: postId as unknown as number } },
        body: { body },
      });
      if (response.status === 201 && data) {
        const received = data.items.filter((c) => !deletedIds.current.has(c.id));
        markCountChanged();
        setItems((now) => mergeItems(items, now, received));
        // 기다리는 동안 이어 쓴 부분은 남긴다. 앞을 고쳐 썼으면 모두 남긴다.
        setBody((now) => (now.startsWith(body) ? now.slice(body.length) : now));
      } else if (response.status === 401) {
        // 작성 중인 댓글은 남기지 않는다(plan.md 3절 "작성 중 세션 만료"). 머리글(레이아웃)도 방문자로 다시 그린다.
        setBody("");
        goToLogin();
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

  function openDelete(id: number, button: HTMLButtonElement) {
    // 확정하고 떠났다가 응답 전에 돌아온 경우다. 지금 열면 두 버튼이 꺼진 채 뜨고, 앞 요청의 응답이 이 팝업을 닫는다.
    if (deleting) return;
    setTarget({ id, button });
    dialogRef.current?.showModal();
    cancelRef.current?.focus();
  }

  // 취소와 Esc는 아무것도 하지 않고 닫는다(plan.md 3절 "삭제 버튼과 팝업").
  function cancelDelete() {
    dialogRef.current?.close();
    target?.button.focus();
    setTarget(null);
  }

  async function confirmDelete() {
    if (!target) return;
    setDeleting(true);
    let next: Comment[] | null = null;
    try {
      const { data, response } = await browserApi.DELETE("/comments/{commentId}", {
        params: { path: { commentId: target.id } },
      });
      if (response.status === 200 && data) {
        next = data.items;
      } else if (response.status === 404) {
        // 그사이 지워진 댓글은 목록에서 뺀다(plan.md 3절 "삭제 결과").
        next = items.filter((c) => c.id !== target.id);
      } else if (response.status === 401) {
        goToLogin();
      }
      // 그 밖의 응답은 팝업만 닫고 목록을 그대로 둔다.
    } catch {
      // 네트워크 오류도 목록을 그대로 둔다.
    }
    dialogRef.current?.close();
    setDeleting(false);
    setTarget(null);
    if (next) {
      markCountChanged();
      deletedIds.current.add(target.id);
      const received = next;
      setItems((now) => mergeItems(items, now, received));
      // 누른 버튼이 사라지므로 제목으로 포커스를 옮긴다.
      headingRef.current?.focus();
    } else {
      target.button.focus();
    }
  }

  return (
    <section aria-labelledby="c-title" className="rounded-lg border border-line bg-surface px-10 pt-7 pb-8">
      <h2 id="c-title" ref={headingRef} tabIndex={-1} className="m-0 mb-1 text-lg font-bold">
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
                    onClick={(e) => openDelete(c.id, e.currentTarget)}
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
      {/* ModalDeleteComment.dc.html */}
      <ConfirmDialog
        dialogRef={dialogRef}
        cancelRef={cancelRef}
        title="댓글을 삭제할까요?"
        description="삭제한 댓글은 되돌릴 수 없어요."
        pending={deleting}
        onCancel={cancelDelete}
        onConfirm={confirmDelete}
      />
    </section>
  );
}
