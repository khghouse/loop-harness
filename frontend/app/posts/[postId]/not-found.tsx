import { AccountSync } from "@/app/_components/account-sync";
import { EmptyState } from "@/app/_components/empty-state";

// 삭제된 글, 없는 번호, 잘못된 주소를 한 화면으로 보인다(DetailNotFound.dc.html).
export default function PostNotFound() {
  return (
    <main className="mx-auto flex max-w-reading flex-col gap-4 px-10 pt-8 pb-14">
      <section aria-labelledby="nf-title" className="rounded-lg border border-line bg-surface">
        <EmptyState
          icon={
            <>
              <path d="M6 3h8l4 4v14H6z" />
              <path d="M14 3v4h4" />
              <path d="M10 12l4 4" />
              <path d="M14 12l-4 4" />
            </>
          }
          title="게시글을 찾을 수 없어요"
          titleAs="h1"
          titleId="nf-title"
          description="삭제되었거나 주소가 올바르지 않은 게시글이에요."
          link={{ href: "/", label: "목록으로" }}
        />
      </section>
      <AccountSync />
    </main>
  );
}
