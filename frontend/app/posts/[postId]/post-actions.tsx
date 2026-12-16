"use client";

import Link from "next/link";

type Props = {
  postId: string;
  canEdit: boolean;
  canDelete: boolean;
};

const buttonClass =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-md border bg-surface px-5 text-md font-bold whitespace-nowrap no-underline";

// 게시글 머리 오른쪽의 수정, 삭제 버튼(DetailAuthor.dc.html, DetailAdmin.dc.html). 보일지는 서버가 준 canEdit, canDelete로만 정한다.
// 시안은 삭제를 링크로 그렸지만 이동하지 않고 팝업을 열므로 버튼이다(plan.md 3절 "상세의 버튼").
export function PostActions({ postId, canEdit, canDelete }: Props) {
  return (
    <div className="flex shrink-0 gap-2">
      {canEdit && (
        <Link href={`/posts/${postId}/edit`} className={`${buttonClass} border-line-strong text-ink`}>
          수정
        </Link>
      )}
      {canDelete && (
        <button type="button" className={`${buttonClass} cursor-pointer border-danger-line text-danger`}>
          삭제
        </button>
      )}
    </div>
  );
}
