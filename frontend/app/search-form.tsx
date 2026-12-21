"use client";

import Form from "next/form";
import { useId } from "react";

import type { PostSort, SearchField } from "@/lib/params";

const fieldClass = "block h-11 rounded-md border border-field bg-surface px-3.5 text-md text-ink";

// SearchForm은 목록 위 검색창이다(Main.dc.html form role="search", post-search plan.md 3절 "검색창").
// 값은 주소의 검색 상태다. 주소가 바뀌면 page.tsx가 key를 바꿔 새로 그린다.
// 최신순이 아니면 정렬을 숨긴 값으로 함께 보내 같은 정렬의 1페이지를 연다(post-sort plan.md 3절 "정렬 유지").
export function SearchForm({ field, q, sort }: { field: SearchField; q: string; sort: PostSort }) {
  // 숨겨진 이전 화면(cacheComponents)이 문서에 남아도 id가 겹치지 않게 한다.
  const id = useId();
  return (
    <Form
      action="/"
      role="search"
      aria-label="게시글 검색"
      className="flex items-center gap-2"
      // 다른 화면으로 가면 이 화면은 숨겨진 채 남는다(cacheComponents). 입력하다 만 값이 뒤로 가기 뒤에 보이지 않게,
      // 숨겨지면 주소의 값으로 되돌린다(Next.js 문서 "Preserving UI state"). 개발 모드의 StrictMode는 ref를 떼었다 다시 붙이므로,
      // 다음 프레임에도 보이면 되돌리지 않는다. 하이드레이션 전에 고른 값이 지워지지 않게 하려는 것이다.
      ref={(form) => () => {
        requestAnimationFrame(() => {
          if (form && !form.checkVisibility()) {
            form.reset();
          }
        });
      }}
    >
      <label htmlFor={`${id}-field`} className="sr-only">
        검색 조건
      </label>
      <select id={`${id}-field`} name="field" defaultValue={field} className={`${fieldClass} w-37.5 shrink-0 pr-2`}>
        <option value="all">제목+내용</option>
        <option value="title">제목</option>
        <option value="author">작성자</option>
      </select>
      <label htmlFor={`${id}-q`} className="sr-only">
        검색어
      </label>
      <input
        id={`${id}-q`}
        type="search"
        name="q"
        defaultValue={q}
        placeholder="검색어를 입력하세요"
        className={`${fieldClass} w-full flex-1 placeholder:text-ink-subtle`}
      />
      {sort !== "latest" && <input type="hidden" name="sort" value={sort} />}
      <button
        type="submit"
        className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-line-strong bg-surface px-4.5 text-md font-bold whitespace-nowrap text-ink hover:text-primary-hover"
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        검색
      </button>
    </Form>
  );
}
