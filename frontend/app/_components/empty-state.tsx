import Link from "next/link";
import type { ReactNode } from "react";

// EmptyState는 빈 화면 안내다(ListNoPosts, ListOutOfRange, ListEmpty, DetailNotFound 시안). 안내 문구가 없으면 그 줄을 그리지 않는다.
export function EmptyState({
  icon,
  title,
  titleAs: Title = "p",
  titleId,
  description,
  link,
}: {
  icon: ReactNode;
  title: string;
  titleAs?: "p" | "h1";
  titleId?: string;
  description?: string;
  link?: { href: string; label: string };
}) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-6 pt-18 pb-20 text-center">
      <svg aria-hidden="true" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-field">
        {icon}
      </svg>
      <Title id={titleId} className="m-0 mt-2 text-lg font-bold text-ink">
        {title}
      </Title>
      {description && <p className="m-0 text-md text-ink-muted">{description}</p>}
      {link && (
        <Link
          href={link.href}
          className="mt-3 inline-flex h-11 items-center justify-center rounded-md border border-line-strong bg-surface px-5 text-md font-bold whitespace-nowrap text-ink no-underline hover:text-primary-hover"
        >
          {link.label}
        </Link>
      )}
    </div>
  );
}
