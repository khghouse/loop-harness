"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { browserApi } from "@/lib/api/client";
import { useCommentCount } from "@/lib/comment-counts";
import { markListsChanged } from "@/lib/list-changes";
import { useShown } from "@/lib/use-shown";

type Props = {
  postId: string;
  canEdit: boolean;
  canDelete: boolean;
  // page.tsx가 읽은 댓글 수. 댓글 영역이 등록, 삭제로 바꾼 수가 있으면 그 값을 쓴다.
  commentCount: number;
};

const buttonClass =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-md border bg-surface px-5 text-md font-bold whitespace-nowrap no-underline";

// 게시글 머리 오른쪽의 수정, 삭제 버튼(DetailAuthor.dc.html, DetailAdmin.dc.html). 보일지는 서버가 준 canEdit, canDelete로만 정한다.
// 시안은 삭제를 링크로 그렸지만 이동하지 않고 팝업을 열므로 버튼이다(plan.md 3절 "상세의 버튼").
export function PostActions({ postId, canEdit, canDelete, commentCount }: Props) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const [deleting, setDeleting] = useState(false);
  const shown = useShown();
  // 떠난 뒤에 삭제 응답이 왔는지. 지운 글의 상세로 돌아오면 다시 받아 찾을 수 없는 게시글 화면을 보인다.
  const gone = useRef(false);
  useLayoutEffect(() => {
    if (gone.current) {
      router.replace(`/posts/${postId}`);
    }
  }, [router, postId]);
  const count = useCommentCount(Number(postId), commentCount);
  const description =
    count > 0 ? `이 글에 달린 댓글 ${count}개도 함께 삭제돼요. 삭제한 뒤에는 되돌릴 수 없어요.` : "삭제한 뒤에는 되돌릴 수 없어요.";

  function openDelete() {
    // 확정하고 떠났다가 응답 전에 돌아온 경우다(comments.tsx openDelete).
    if (deleting) return;
    dialogRef.current?.showModal();
    cancelRef.current?.focus();
  }

  // 취소와 Esc, 예상하지 못한 응답은 팝업만 닫고 상세를 그대로 둔다(plan.md 3절 "삭제 팝업", "삭제 결과").
  function closeDelete() {
    dialogRef.current?.close();
    deleteRef.current?.focus();
  }

  async function confirmDelete() {
    setDeleting(true);
    let status = 0;
    try {
      const { response } = await browserApi.DELETE("/posts/{postId}", {
        params: { path: { postId: postId as unknown as number } },
      });
      status = response.status;
    } catch {
      // 네트워크 오류도 상세를 그대로 둔다.
    }
    setDeleting(false);
    // 이동하기 전에 닫는다. 숨겨진 상세에 모달이 열린 채 남으면 다음 화면이 입력을 받지 않는다(QA-D1).
    dialogRef.current?.close();
    const deleted = status === 204 || status === 404;
    if (!shown.current) {
      // 응답을 기다리다 떠났으면 지금 보는 화면을 옮기지 않는다.
      gone.current = deleted;
      if (deleted || status === 401) {
        markListsChanged();
      }
      return;
    }
    if (deleted) {
      // refresh로 클라이언트 캐시를 버려 뒤로 가기로 돌아간 목록도 서버에서 다시 그리게 한다(plan.md 3절 "삭제 뒤 남은 화면").
      // 상세는 기록에서 목록으로 바꾼다.
      router.refresh();
      router.replace("/");
      return;
    }
    if (status === 401) {
      // 댓글 삭제와 같다(comments.tsx goToLogin).
      router.replace(`/login?next=${encodeURIComponent(`/posts/${postId}`)}`);
      router.refresh();
      return;
    }
    deleteRef.current?.focus();
  }

  return (
    <div className="flex shrink-0 gap-2">
      {canEdit && (
        <Link href={`/posts/${postId}/edit`} className={`${buttonClass} border-line-strong text-ink`}>
          수정
        </Link>
      )}
      {canDelete && (
        <>
          <button
            ref={deleteRef}
            type="button"
            onClick={openDelete}
            className={`${buttonClass} cursor-pointer border-danger-line text-danger`}
          >
            삭제
          </button>
          {/* ModalDeletePost.dc.html */}
          <ConfirmDialog
            dialogRef={dialogRef}
            cancelRef={cancelRef}
            title="게시글을 삭제할까요?"
            description={description}
            pending={deleting}
            onCancel={closeDelete}
            onConfirm={confirmDelete}
          />
        </>
      )}
    </div>
  );
}
