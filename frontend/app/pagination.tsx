import Link from "next/link";

import { pageGroup } from "@/lib/pagination";

const itemClass = "inline-flex h-10 min-w-10 items-center justify-center rounded-md px-2 text-md no-underline";
const disabledClass = `${itemClass} cursor-not-allowed border border-line bg-canvas text-field`;
const arrowClass = `${itemClass} border border-line-strong bg-surface text-ink hover:text-primary-hover`;

function Arrow({ direction }: { direction: "prev" | "next" }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={direction === "prev" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}

function GroupButton({ direction, target }: { direction: "prev" | "next"; target: number | null }) {
  const label = direction === "prev" ? "이전 5페이지" : "다음 5페이지";
  if (target === null) {
    return (
      <button type="button" disabled aria-label={label} className={disabledClass}>
        <Arrow direction={direction} />
      </button>
    );
  }
  return (
    <Link href={`/?page=${target}`} aria-label={label} className={arrowClass}>
      <Arrow direction={direction} />
    </Link>
  );
}

// Pagination은 목록 하단의 페이지 이동 영역이다(Main.dc.html, ListOutOfRange.dc.html).
export function Pagination({ page, totalPages }: { page: number; totalPages: number }) {
  const group = pageGroup(page, totalPages);
  return (
    <nav aria-label="페이지 이동" className="flex justify-center pt-8 pb-2">
      <ul className="m-0 flex list-none gap-1 p-0">
        <li>
          <GroupButton direction="prev" target={group.prev} />
        </li>
        {group.pages.map((n) => (
          <li key={n}>
            {n === group.current ? (
              <Link href={`/?page=${n}`} aria-current="page" aria-label={`${n}페이지, 현재 페이지`} className={`${itemClass} bg-primary font-bold text-surface`}>
                {n}
              </Link>
            ) : (
              <Link href={`/?page=${n}`} aria-label={`${n}페이지`} className={`${itemClass} text-ink hover:text-primary-hover`}>
                {n}
              </Link>
            )}
          </li>
        ))}
        <li>
          <GroupButton direction="next" target={group.next} />
        </li>
      </ul>
    </nav>
  );
}
