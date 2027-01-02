"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { browserApi } from "@/lib/api/client";
import { formatRemaining, formatTime } from "@/lib/format";
import { markListsChanged } from "@/lib/list-changes";
import { safeNextPath } from "@/lib/next-path";
import { useShown } from "@/lib/use-shown";

type Failure = { kind: "wrong"; remaining: number } | { kind: "locked"; until: string };

const inputClass =
  "block h-11 w-full rounded-md border border-field bg-surface px-3.5 text-md text-ink placeholder:text-ink-subtle";

// 로그인 폼(Login.dc.html). 실패하면 LoginError.dc.html, 잠기면 LoginLocked.dc.html대로 안내한다.
export function LoginForm({ next }: { next?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [now, setNow] = useState(0);
  const [pending, setPending] = useState(false);
  const shown = useShown();

  const remainingMs = failure?.kind === "locked" ? Date.parse(failure.until) - now : 0;
  // 남은 시간이 0이 되면 안내를 지우고 버튼을 켠다(plan.md 3절 "로그인 잠금 화면").
  const locked = failure?.kind === "locked" && remainingMs > 0;

  useEffect(() => {
    if (!locked) {
      return;
    }
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [locked]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const { error, response } = await browserApi.POST("/sessions", { body: { email, password } });
      // 403은 다른 탭에서 이미 로그인한 경우다(plan.md 3절 "예상하지 못한 응답").
      if (response.status === 201 || response.status === 403) {
        // 응답을 기다리다 떠났으면 지금 보는 화면을 옮기지 않는다.
        if (!shown.current) {
          markListsChanged();
          return;
        }
        // 머리글(루트 레이아웃)까지 새로 그리면서 돌아갈 화면을 한 번만 부르려고 전체 이동한다.
        // router.push와 refresh를 함께 쓰면 상세를 두 번 불러 조회수가 2 오른다(QC-013).
        window.location.assign(response.status === 201 ? safeNextPath(next) : "/");
        return;
      }
      if (response.status === 401 && error?.remainingAttempts !== undefined) {
        setFailure({ kind: "wrong", remaining: error.remainingAttempts });
      } else if (response.status === 429 && error?.lockedUntil) {
        setNow(Date.now());
        setFailure({ kind: "locked", until: error.lockedUntil });
      }
    } catch {
      // 네트워크 오류는 화면 정의가 없어 폼을 그대로 둔다(plan.md 3절 "예상하지 못한 응답").
    }
    setPending(false);
  }

  return (
    <>
      {failure?.kind === "wrong" && (
        <div role="alert" className="mb-5 flex items-start gap-2 rounded-md bg-danger-soft px-4 py-3 text-sm text-danger">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5.5" />
            <path d="M12 16.5h.01" />
          </svg>
          <span>
            이메일 또는 비밀번호가 올바르지 않아요. 5회 연속으로 틀리면 10분 동안 로그인할 수 없어요. (남은 횟수{" "}
            {failure.remaining}회)
          </span>
        </div>
      )}
      {locked && (
        <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-md border border-notice/30 bg-notice-soft px-4 py-3.5 text-sm text-notice">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0">
            <rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>
          <span>
            <strong className="block font-bold">로그인이 잠시 제한되었어요</strong>
            비밀번호를 5회 연속으로 틀려 10분 동안 로그인할 수 없어요. {formatTime(failure.until)} 이후에 다시 시도해 주세요.
          </span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <label htmlFor="l-email" className="mb-2 block text-sm font-bold text-ink">
            이메일
          </label>
          <input
            id="l-email"
            type="email"
            required
            placeholder="name@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            // 잠금은 이메일 단위라 이메일을 다시 입력하면 잠금 안내를 지운다. 같은 값을 다시 입력해도 지우도록 input 이벤트를 본다.
            onInput={() => failure?.kind === "locked" && setFailure(null)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="l-pw" className="mb-2 block text-sm font-bold text-ink">
            비밀번호
          </label>
          <input
            id="l-pw"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="pt-2">
          <button
            type="submit"
            disabled={pending || locked}
            aria-describedby={locked ? "lock-hint" : undefined}
            className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-md border border-primary bg-primary text-base font-bold text-surface hover:bg-primary-hover disabled:cursor-not-allowed disabled:border-line disabled:bg-line disabled:text-ink-muted"
          >
            로그인
          </button>
          {locked && (
            <p id="lock-hint" className="m-0 mt-2 text-center text-xs text-ink-muted">
              남은 시간 {formatRemaining(remainingMs)}
            </p>
          )}
        </div>
      </form>
      <p className="m-0 mt-6 border-t border-line pt-5 text-center text-sm text-ink-muted">
        아직 회원이 아니신가요?{" "}
        <Link href="/signup" className="font-bold text-primary hover:text-primary-hover">
          회원가입
        </Link>
      </p>
    </>
  );
}
