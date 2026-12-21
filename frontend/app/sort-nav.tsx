import Link from "next/link";

import { listHref, type PostSort, type Search } from "@/lib/params";

const sorts: { sort: PostSort; label: string }[] = [
  { sort: "latest", label: "최신순" },
  { sort: "views", label: "조회순" },
  { sort: "comments", label: "댓글순" },
];

const itemClass = "inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm no-underline";

// SortNav는 목록의 정렬 줄이다(Main.dc.html nav aria-label="정렬", post-sort plan.md 3절 "정렬 줄").
// 링크는 지금 검색 상태를 이어 가는 1페이지 주소다.
export function SortNav({ search, current }: { search: Search; current: PostSort }) {
  return (
    <nav aria-label="정렬">
      <ul className="m-0 flex list-none gap-1 p-0">
        {sorts.map(({ sort, label }) => (
          <li key={sort}>
            {sort === current ? (
              <Link href={listHref({ ...search, sort })} aria-current="true" className={`${itemClass} bg-primary-soft font-bold text-primary-hover`}>
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                {label}
              </Link>
            ) : (
              <Link href={listHref({ ...search, sort })} className={`${itemClass} text-ink-muted hover:text-primary-hover`}>
                {label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
