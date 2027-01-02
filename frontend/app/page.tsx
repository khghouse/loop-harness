import Link from "next/link";
import { Suspense } from "react";

import { AccountSync } from "@/app/_components/account-sync";
import { EmptyState } from "@/app/_components/empty-state";
import { RefetchChangedList } from "@/app/_components/refetch-changed";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema.gen";
import { formatListDate } from "@/lib/format";
import { type ListState, listHref, parseField, parsePage, parseQuery, parseSort, type Search } from "@/lib/params";

import { CommentCount } from "./comment-count";
import { Pagination } from "./pagination";
import { SearchForm } from "./search-form";
import { SortNav } from "./sort-nav";

type PostSummary = components["schemas"]["PostSummary"];

const thClass = "h-12 border-b border-line-strong bg-canvas px-3 text-sm font-bold text-ink-muted";
const tdClass = "h-13 border-b border-line px-3 text-md whitespace-nowrap";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex max-w-content flex-col gap-5 px-10 pt-8 pb-14">
      <h1 className="sr-only">게시글 목록</h1>
      <Suspense>
        <SearchBar searchParams={searchParams} />
      </Suspense>
      <div className="flex items-center justify-between gap-4">
        <Suspense>
          <SortBar searchParams={searchParams} />
        </Suspense>
        {/* 정렬 줄 오른쪽이다. 방문자는 proxy가 로그인 화면으로 보낸다(post-writing plan.md 3절 "글쓰기 버튼"). */}
        <Link
          href="/posts/new"
          className="ml-auto inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-primary bg-primary px-5 text-md font-bold whitespace-nowrap text-surface no-underline hover:bg-primary-hover"
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 20h4L19 9l-4-4L4 16v4z" />
          </svg>
          글쓰기
        </Link>
      </div>
      <Suspense>
        <PostList searchParams={searchParams} />
      </Suspense>
      <AccountSync />
    </main>
  );
}

// SearchBar는 주소의 검색 상태를 검색창에 보인다. 검색어 칸은 q 그대로이고, q가 여러 번 오면 비운다(post-search plan.md 3절 "검색창").
async function SearchBar({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  // 주소가 바뀌면 새로 그려 이전 입력이 남지 않게 한다.
  return (
    <SearchForm
      key={JSON.stringify(params)}
      field={parseField(params.field)}
      q={typeof params.q === "string" ? params.q : ""}
      sort={parseSort(params.sort)}
    />
  );
}

// SortBar는 주소의 정렬을 정렬 줄에 보인다. 화면 상태와 관계없이 늘 보인다(post-sort plan.md 3절 "정렬 줄").
async function SortBar({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  return <SortNav search={{ field: parseField(params.field), q: parseQuery(params.q) }} current={parseSort(params.sort)} />;
}

async function PostList({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const page = parsePage(params.page);
  const search: Search = { field: parseField(params.field), q: parseQuery(params.q) };
  const sort = parseSort(params.sort);
  const state: ListState = { ...search, sort };
  const searching = search.q !== "";
  // 검색하지 않으면 field, q를 넘기지 않는다(post-search plan.md 3절 "화면이 주소를 읽는 법").
  const query = searching ? { field: search.field, q: search.q, sort, page } : { sort, page };
  const { data, error } = await api.GET("/posts", { params: { query } });
  if (error || !data) {
    throw new Error(`GET /posts?sort=${sort}&page=${page} failed`);
  }
  const { items, totalPages } = data;

  // 화면 상태는 post-search plan.md 3절 "화면 상태" 순서다.
  if (searching && totalPages === 0) {
    return (
      <PostTable caption="게시글 목록 (검색 결과 없음)" items={items}>
        <EmptyState
          icon={
            <>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
              <path d="M8.5 11h5" />
            </>
          }
          title={`‘${search.q}’ 검색 결과가 없어요`}
          description={search.field === "all" ? undefined : "검색어를 바꾸거나 검색 조건을 ‘제목+내용’으로 넓혀 보세요."}
          // 검색은 지우고 정렬은 이어 간다(post-sort plan.md 3절 "정렬 유지").
          link={{ href: listHref({ field: "all", q: "", sort }), label: "전체 목록 보기" }}
        />
      </PostTable>
    );
  }

  if (totalPages === 0) {
    return (
      <PostTable caption="게시글 목록 (게시글 없음)" items={items}>
        <EmptyState
          icon={
            <>
              <path d="M6 3h8l4 4v14H6z" />
              <path d="M14 3v4h4" />
              <path d="M9 12h6" />
              <path d="M9 16h4" />
            </>
          }
          title="아직 게시글이 없어요"
          description="첫 번째 글의 주인공이 되어 보세요. 글은 로그인한 회원만 쓸 수 있어요."
        />
      </PostTable>
    );
  }

  return (
    <>
      {items.length === 0 ? (
        <PostTable caption="게시글 목록 (없는 페이지)" items={items}>
          <EmptyState
            icon={
              <>
                <rect x="4" y="5" width="12" height="15" rx="1.5" />
                <path d="M8 5V3.5h12V17h-4" />
                <path d="M7.5 12.5h5" />
              </>
            }
            title={`${page}페이지에는 게시글이 없어요`}
            description={`게시글은 ${totalPages}페이지까지 있어요. 첫 페이지부터 다시 둘러보세요.`}
            link={{ href: listHref(state), label: "첫 페이지로" }}
          />
        </PostTable>
      ) : (
        <PostTable caption="게시글 목록" items={items} />
      )}
      <Pagination page={page} totalPages={totalPages} state={state} />
    </>
  );
}

function PostTable({ caption, items, children }: { caption: string; items: PostSummary[]; children?: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <RefetchChangedList items={items} />
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${thClass} w-24 text-center`}>번호</th>
            <th scope="col" className={`${thClass} text-left`}>제목</th>
            <th scope="col" className={`${thClass} w-40 text-left`}>작성자</th>
            <th scope="col" className={`${thClass} w-28 text-center`}>작성일</th>
            <th scope="col" className={`${thClass} w-28 pr-5 text-right`}>조회</th>
          </tr>
        </thead>
        {items.length > 0 && (
          <tbody>
            {items.map((post) => (
              <tr key={post.id}>
                <td className={`${tdClass} text-center text-ink-muted`}>{post.id}</td>
                <td className={tdClass}>
                  <div className="flex min-w-0 items-center gap-1.5">
                    {/* 상세를 열면 조회수가 오르므로 프리페치하지 않는다(plan.md 3절 "조회수 증가"). */}
                    <Link href={`/posts/${post.id}`} prefetch={false} className="min-w-0 truncate text-ink no-underline hover:text-primary-hover">
                      {post.title}
                    </Link>
                    <CommentCount post={post} />
                  </div>
                </td>
                <td className={`${tdClass} truncate`}>{post.authorNickname}</td>
                <td className={`${tdClass} text-center text-ink-muted`}>{formatListDate(post.createdAt)}</td>
                <td className={`${tdClass} text-right text-ink-muted`}>{post.viewCount}</td>
              </tr>
            ))}
          </tbody>
        )}
      </table>
      {children}
    </div>
  );
}
