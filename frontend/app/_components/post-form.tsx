"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";

import { browserApi } from "@/lib/api/client";
import { countChars, formatCount, limitChars } from "@/lib/char-count";
import { markListsChanged, markPostChanged } from "@/lib/late-changes";

const maxTitle = 50;
const maxBody = 5000;

type Errors = { title?: boolean; body?: boolean };

type PostInput = { title: string; body: string };

const emptyPost: PostInput = { title: "", body: "" };

// 글마다 마지막으로 보낸 저장의 번호. 저장하면 수정 화면이 새로 만들어질 수 있어 컴포넌트 밖에 둔다.
const lastSaves = new Map<string, number>();

type PostFormProps = {
  // 수정할 게시글 ID. 없으면 작성(POST /posts), 있으면 수정(PUT /posts/{postId})이다.
  // 경로에서 검사한 문자열을 그대로 받는다(2^53을 넘는 int64를 Number로 바꾸지 않는다).
  postId?: string;
  // 서버가 준 처음 값. 응답마다 새 객체라, 값이 같아도 새로 받은 것인지 객체로 구분한다.
  initial?: PostInput;
  submitLabel: string;
  cancelHref: string;
  // 401이면 가는 로그인 주소(next에 이 화면).
  loginPath: string;
};

// 글 작성과 수정이 함께 쓰는 폼(WriteEmpty.dc.html, WriteEdit.dc.html). 빈 항목은 서버의 fields로 WriteError.dc.html대로,
// 최대 글자 수는 WriteMax.dc.html대로 보인다. 쓰거나 고치던 내용은 브라우저 저장소에 두지 않는다(post-writing plan.md 3절 "취소").
export function PostForm({ postId, initial = emptyPost, submitLabel, cancelHref, loginPath }: PostFormProps) {
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();

  // 서버가 새 처음 값을 주면(수정 저장 뒤 refresh, 다시 열기) 그 값으로 바꾼다. 숨겨진 채로 받아도 다시 열면 저장한 값이다(post-manage plan.md 3절 "수정 화면").
  // 지금 처음 값(이 폼이 막 저장했으면 그 값)과 같으면 바꾸지 않는다. 그사이 입력한 글자를 덮지 않기 위해서다(QA-D2).
  const [shownInitial, setShownInitial] = useState(initial);
  const [saved, setSaved] = useState<PostInput | null>(null);
  if (shownInitial !== initial) {
    const current = saved ?? shownInitial;
    setShownInitial(initial);
    setSaved(null);
    if (current.title !== initial.title || current.body !== initial.body) {
      setTitle(initial.title);
      setBody(initial.body);
      setErrors({});
    }
  }
  const initialRef = useRef(shownInitial);
  useLayoutEffect(() => {
    initialRef.current = saved ?? shownInitial;
  });
  // 화면을 떠난 횟수. 제출할 때와 다르면 응답을 기다리다 떠난 것이다. 다시 열어 새로 쓰고 있어도 떠난 것으로 본다.
  const leaves = useRef(0);
  // Next.js는 떠난 화면을 Activity로 숨겨 상태를 남기므로, 숨겨질 때 처음 값으로 되돌려 다시 열면 처음 폼이 되게 한다(post-writing plan.md 3절 "취소").
  // 처음 값이 바뀔 때는 돌지 않게 의존성을 비우고, 되돌릴 값은 ref에서 최신 값을 읽는다.
  useLayoutEffect(
    () => () => {
      leaves.current += 1;
      setTitle(initialRef.current.title);
      setBody(initialRef.current.body);
      setErrors({});
      setPending(false);
    },
    [],
  );

  // 작성은 POST /posts, 수정은 PUT /posts/{postId}. 성공하면 이동할 상세 주소를, 아니면 응답 상태와 오류를 돌려준다.
  async function submit() {
    if (postId === undefined) {
      const { data, error, response } = await browserApi.POST("/posts", { body: { title, body } });
      return { detail: response.status === 201 && data ? `/posts/${data.id}` : undefined, error, status: response.status };
    }
    const save = (lastSaves.get(postId) ?? 0) + 1;
    lastSaves.set(postId, save);
    let succeeded = false;
    try {
      const { error, response } = await browserApi.PUT("/posts/{postId}", {
        params: { path: { postId: postId as unknown as number } },
        body: { title, body },
      });
      succeeded = response.status === 204;
      return { detail: succeeded ? `/posts/${postId}` : undefined, error, status: response.status, save };
    } finally {
      // 실패한 저장은 세지 않는다. 먼저 보낸 저장의 늦은 응답을 버리지 않게 한다.
      if (!succeeded && lastSaves.get(postId) === save) {
        lastSaves.set(postId, save - 1);
      }
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const leavesAtSubmit = leaves.current;
    const hasLeft = () => leaves.current !== leavesAtSubmit;
    const before = initialRef.current;
    try {
      const { detail, error, status, save } = await submit();
      if (detail) {
        if (postId !== undefined) {
          // 저장한 값이 새 처음 값이다. 숨긴 화면은 서버가 준 새 값을 다시 보일 때에야 반영하므로,
          // 옛 처음 값으로 되돌려 두면 다시 열 때 잠깐 옛 값이 보이고 그사이 입력이 덮인다(QA-D2).
          // 서버는 제목 앞뒤 공백을 지워 저장하므로 같게 다듬는다(코드 리뷰 2회차 B1).
          const next = { title: title.trim(), body };
          if (hasLeft() && lastSaves.get(postId) !== save) {
            // 떠난 사이 다시 저장했다. 늦게 온 먼저 값으로 되돌리지 않는다.
            markListsChanged();
            return;
          }
          initialRef.current = next;
          setSaved(next);
          if (hasLeft()) {
            markPostChanged(postId, next);
            // 떠날 때 저장 전 값으로 되돌려 둔 칸도 저장한 값으로 바꾼다. 다시 열어 고치던 칸은 그대로 둔다.
            setTitle((now) => (now === before.title ? next.title : now));
            setBody((now) => (now === before.body ? next.body : now));
            return;
          }
        }
      }
      if (hasLeft()) {
        // 응답을 기다리다 떠났으면 지금 보는 화면을 옮기지 않고, 늦게 온 오류도 보이지 않는다.
        if (detail || status === 401) {
          markListsChanged();
        }
        return;
      }
      if (detail) {
        // 남아 있는 목록과 상세에 바뀐 글이 보이도록 이동 전에 클라이언트 캐시를 비운다(QC-003). 상세는 이동 뒤 새로 고치지 않아 한 번만 부른다.
        router.refresh();
        // 뒤로 가면 작성, 수정 화면이 아니도록 기록을 바꾼다(post-writing plan.md 3절 "등록 성공", post-manage plan.md 3절 "저장 성공").
        router.replace(detail);
        return;
      }
      if (status === 401) {
        // 머리글(레이아웃)도 방문자로 다시 그린다(post-writing plan.md 3절 "작성 중 세션 만료").
        router.push(loginPath);
        router.refresh();
        return;
      }
      if (status === 400 && error?.fields) {
        const next: Errors = {
          title: error.fields.some((f) => f.field === "title"),
          body: error.fields.some((f) => f.field === "body"),
        };
        setErrors(next);
        // 첫 번째 틀린 칸에 포커스를 옮긴다(post-writing plan.md 3절 "빈 항목 오류 표시").
        (next.title ? titleRef : bodyRef).current?.focus();
      }
    } catch {
      // 네트워크 오류는 화면 정의가 없어 폼을 그대로 둔다(post-writing plan.md 3절 "예상하지 못한 응답").
    }
    if (!hasLeft()) {
      setPending(false);
    }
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
          href={cancelHref}
          className="inline-flex h-11 min-w-28 items-center justify-center rounded-md border border-line-strong bg-surface px-5 text-md font-bold text-ink no-underline"
        >
          취소
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 min-w-28 cursor-pointer items-center justify-center rounded-md border border-primary bg-primary px-5 text-md font-bold text-surface hover:bg-primary-hover disabled:cursor-default"
        >
          {submitLabel}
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

// 입력칸 하나와 그 아래의 오류, 최대치 안내, 글자 수. aria-describedby는 시안 값 그대로다(post-writing plan.md 3절 "글자 수 표시").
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
