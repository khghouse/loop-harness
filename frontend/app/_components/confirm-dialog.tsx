"use client";

import { type RefObject, useId, useLayoutEffect } from "react";

type Props = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  cancelRef: RefObject<HTMLButtonElement | null>;
  title: string;
  description: string;
  // 확정 요청 중이면 두 버튼과 Esc를 막는다.
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

// 삭제 확인 팝업(ModalDeleteComment.dc.html, ModalDeletePost.dc.html). 네이티브 <dialog>의 showModal로 화면 전체를 덮어
// 바깥을 막고 Esc를 받는다(CB-D-025). 여는 쪽이 showModal()을 부르고 cancelRef에 포커스를 둔다.
// id는 시안의 dlg-title, dlg-desc를 바탕으로 하되 한 화면에 팝업이 둘이라 겹치지 않게 useId를 붙인다.
export function ConfirmDialog({ dialogRef, cancelRef, title, description, pending, onCancel, onConfirm }: Props) {
  const id = useId();
  // Next.js는 떠난 화면을 Activity로 숨겨 DOM을 남긴다. 열린 채 숨으면 돌아왔을 때 모달이 아닌 상자로 보이므로 숨겨질 때 닫는다.
  // 숨은 동안에는 ref가 비어 여는 쪽이 닫을 수 없다.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, [dialogRef]);
  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={`dlg-title${id}`}
      aria-describedby={`dlg-desc${id}`}
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) onCancel();
      }}
      className="m-auto w-110 max-w-full rounded-lg bg-surface px-7 pt-7 pb-6 text-ink shadow-dialog backdrop:bg-scrim"
    >
      <h2 id={`dlg-title${id}`} className="m-0 text-xl font-bold">
        {title}
      </h2>
      <p id={`dlg-desc${id}`} className="m-0 mt-3 text-md leading-reading text-ink-muted">
        {description}
      </p>
      <div className="mt-7 flex justify-end gap-2">
        <button
          ref={cancelRef}
          type="button"
          disabled={pending}
          onClick={onCancel}
          className="inline-flex h-11 min-w-24 cursor-pointer items-center justify-center rounded-md border border-line-strong bg-surface px-5 text-md font-bold whitespace-nowrap text-ink disabled:cursor-default"
        >
          취소
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={onConfirm}
          className="inline-flex h-11 min-w-24 cursor-pointer items-center justify-center rounded-md border border-danger bg-danger px-5 text-md font-bold whitespace-nowrap text-surface disabled:cursor-default"
        >
          삭제
        </button>
      </div>
    </dialog>
  );
}
