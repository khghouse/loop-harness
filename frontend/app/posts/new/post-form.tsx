"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";

import { browserApi } from "@/lib/api/client";
import { countChars, formatCount, limitChars } from "@/lib/char-count";

const maxTitle = 50;
const maxBody = 5000;
const loginPath = "/login?next=%2Fposts%2Fnew";

type Errors = { title?: boolean; body?: boolean };

// 글 작성 폼(WriteEmpty.dc.html). 빈 항목은 서버의 fields로 WriteError.dc.html대로, 최대 글자 수는 WriteMax.dc.html대로 보인다.
// 작성 중인 내용은 브라우저 저장소에 두지 않는다(plan.md 3절 "취소").
export function PostForm() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();

  // Next.js는 떠난 화면을 Activity로 숨겨 상태를 남기므로, 숨겨질 때 비워 다시 열면 빈 폼이 되게 한다(plan.md 3절 "취소").
  useLayoutEffect(
    () => () => {
      setTitle("");
      setBody("");
      setErrors({});
      setPending(false);
    },
    [],
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const { data, error, response } = await browserApi.POST("/posts", { body: { title, body } });
      if (response.status === 201 && data) {
        // 남아 있는 목록에 새 글이 보이도록 이동 전에 클라이언트 캐시를 비운다(QC-003). 상세는 이동 뒤 새로 고치지 않아 한 번만 부른다.
        router.refresh();
        // 뒤로 가면 목록으로 가도록 기록을 바꾼다(plan.md 3절 "등록 성공").
        router.replace(`/posts/${data.id}`);
        return;
      }
      if (response.status === 401) {
        // 머리글(레이아웃)도 방문자로 다시 그린다(plan.md 3절 "작성 중 세션 만료").
        router.push(loginPath);
        router.refresh();
        return;
      }
      if (response.status === 400 && error?.fields) {
        const next: Errors = {
          title: error.fields.some((f) => f.field === "title"),
          body: error.fields.some((f) => f.field === "body"),
        };
        setErrors(next);
        // 첫 번째 틀린 칸에 포커스를 옮긴다(plan.md 3절 "빈 항목 오류 표시").
        (next.title ? titleRef : bodyRef).current?.focus();
      }
    } catch {
      // 네트워크 오류는 화면 정의가 없어 폼을 그대로 둔다(plan.md 3절 "예상하지 못한 응답").
    }
    setPending(false);
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-col gap-7 rounded-lg border border-line bg-surface px-10 py-8"
    >
      {(errors.title || errors.body) && (
        <div role="alert" className="flex items-start gap-2 rounded-md bg-danger-soft px-4 py-3 text-sm text-danger">
          <ErrorIcon />
          <span>입력하지 않은 항목이 있어요. 표시된 항목을 확인해 주세요.</span>
        </div>
      )}
      <Field
        id="w-title"
        label="제목"
        prefix="t"
        max={maxTitle}
        count={countChars(title)}
        error={errors.title ? "제목을 입력해 주세요." : undefined}
        maxNotice="제목은 50자까지 입력할 수 있어요."
      >
        {(fieldProps) => (
          <input
            ref={titleRef}
            type="text"
            placeholder="제목을 입력하세요"
            value={title}
            onChange={(e) => setTitle(limitChars(e.target.value, maxTitle))}
            {...fieldProps}
            className={`h-11 px-3.5 ${fieldProps.className}`}
          />
        )}
      </Field>
      <Field
        id="w-content"
        label="내용"
        prefix="c"
        max={maxBody}
        count={countChars(body)}
        error={errors.body ? "내용을 입력해 주세요." : undefined}
        maxNotice="내용은 5,000자까지 입력할 수 있어요. 더 이상 입력되지 않아요."
      >
        {(fieldProps) => (
          <textarea
            ref={bodyRef}
            placeholder="내용을 입력하세요"
            value={body}
            onChange={(e) => setBody(limitChars(e.target.value, maxBody))}
            {...fieldProps}
            className={`h-100 resize-y px-3.5 py-3 leading-reading ${fieldProps.className}`}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-6">
        <Link
          href="/"
          className="inline-flex h-11 min-w-28 items-center justify-center rounded-md border border-line-strong bg-surface px-5 text-md font-bold text-ink no-underline"
        >
          취소
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 min-w-28 cursor-pointer items-center justify-center rounded-md border border-primary bg-primary px-5 text-md font-bold text-surface hover:bg-primary-hover disabled:cursor-default"
        >
          등록
        </button>
      </div>
    </form>
  );
}

type FieldProps = {
  id: string;
  label: string;
  prefix: "t" | "c";
  max: number;
  count: number;
  error?: string;
  maxNotice: string;
  children: (props: {
    id: string;
    "aria-describedby": string;
    "aria-invalid": true | undefined;
    className: string;
  }) => React.ReactNode;
};

// 입력칸 하나와 그 아래의 오류, 최대치 안내, 글자 수. aria-describedby는 시안 값 그대로다(plan.md 3절 "글자 수 표시").
function Field({ id, label, prefix, max, count, error, maxNotice, children }: FieldProps) {
  const full = count >= max;
  return (
    <div className="flex items-start gap-4">
      <label htmlFor={id} className="mt-3 w-24 shrink-0 text-sm font-bold text-ink">
        {label}
      </label>
      <div className="min-w-0 flex-1">
        {children({
          id,
          "aria-describedby": `${prefix}-count ${error ? `${prefix}-err` : `${prefix}-max`}`,
          "aria-invalid": error ? true : undefined,
          className: `block w-full rounded-md border bg-surface text-md text-ink placeholder:text-ink-subtle ${error ? "border-danger ring-1 ring-danger" : "border-field"}`,
        })}
        <div className="flex justify-between gap-4">
          <div>
            {error && (
              <p id={`${prefix}-err`} className="m-0 mt-2 flex items-start gap-1.5 text-xs text-danger">
                <ErrorIcon />
                <span>{error}</span>
              </p>
            )}
            {full && (
              <p id={`${prefix}-max`} className="m-0 mt-2 flex items-start gap-1.5 text-xs text-notice">
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v6" />
                  <path d="M12 7.5h.01" />
                </svg>
                <span>{maxNotice}</span>
              </p>
            )}
          </div>
          <p id={`${prefix}-count`} className="m-0 mt-2 text-xs whitespace-nowrap text-ink-muted">
            <span className={`font-bold ${full ? "text-notice" : "text-ink"}`}>{formatCount(count)}</span> / {formatCount(max)}
          </p>
        </div>
      </div>
    </div>
  );
}

function ErrorIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5" />
      <path d="M12 16.5h.01" />
    </svg>
  );
}
