"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { browserApi } from "@/lib/api/client";
import type { components } from "@/lib/api/schema.gen";
import { stripNul } from "@/lib/char-count";
import { markListsChanged } from "@/lib/late-changes";
import { useShown } from "@/lib/use-shown";

type FieldName = keyof components["schemas"]["SignUpRequest"];
type Reason = components["schemas"]["FieldError"]["reason"];

// 입력창별 오류 문구(plan.md 3절 "시안의 제안 문구").
const messages: Record<FieldName, Partial<Record<Reason, string>>> = {
  email: {
    invalid: "올바른 이메일 형식이 아니에요. 예: name@example.com",
    duplicate: "이미 가입된 이메일이에요. 가입한 적이 있다면 로그인해 주세요.",
  },
  nickname: {
    invalid: "닉네임은 2~12자로 입력해 주세요.",
    duplicate: "이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요.",
  },
  password: { invalid: "영문과 숫자를 모두 넣어 8자 이상으로 만들어 주세요." },
  passwordConfirm: { mismatch: "비밀번호가 일치하지 않아요. 다시 확인해 주세요." },
};

type Values = Record<FieldName, string>;
type Errors = Partial<Record<FieldName, Reason>>;

// 회원가입 폼(Signup.dc.html). 규칙 검사는 서버의 fields로만 한다(plan.md 3절 "화면의 검사").
export function SignupForm() {
  const [values, setValues] = useState<Values>({ email: "", nickname: "", password: "", passwordConfirm: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const router = useRouter();
  const shown = useShown();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const { error, response } = await browserApi.POST("/members", { body: values });
      // 목록으로 가며 머리글(레이아웃)도 새로 그린다. 403은 다른 탭에서 이미 로그인한 경우다(plan.md 3절 "예상하지 못한 응답").
      if (response.status === 201 || response.status === 403) {
        // 응답을 기다리다 떠났으면 지금 보는 화면을 옮기지 않는다.
        if (!shown.current) {
          markListsChanged();
          return;
        }
        router.push("/");
        router.refresh();
        return;
      }
      if ((response.status === 400 || response.status === 409) && error?.fields) {
        setErrors(Object.fromEntries(error.fields.map((f) => [f.field, f.reason])));
      }
    } catch {
      // 네트워크 오류는 화면 정의가 없어 폼을 그대로 둔다(plan.md 3절 "예상하지 못한 응답").
    }
    setPending(false);
  }

  function field(name: FieldName) {
    return {
      value: values[name],
      error: errors[name] && messages[name][errors[name]],
      // 비밀번호는 사용자가 넣은 값을 바꾸지 않는다.
      onChange: (value: string) =>
        setValues((v) => ({ ...v, [name]: name === "email" || name === "nickname" ? stripNul(value) : value })),
    };
  }

  return (
    <>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field
          id="s-email"
          label="이메일"
          type="email"
          placeholder="name@example.com"
          autoComplete="email"
          {...field("email")}
          extra={
            errors.email === "duplicate" && (
              <p className="m-0 mt-1 ml-5.5 text-xs">
                <Link href="/login" className="font-bold text-primary hover:text-primary-hover">
                  로그인하러 가기
                </Link>
              </p>
            )
          }
        />
        <Field
          id="s-nick"
          label="닉네임"
          type="text"
          placeholder="2~12자"
          autoComplete="nickname"
          hint="2~12자로 입력해 주세요."
          {...field("nickname")}
        />
        <Field
          id="s-pw"
          label="비밀번호"
          type="password"
          placeholder="8자 이상, 영문과 숫자 조합"
          autoComplete="new-password"
          hint="영문과 숫자를 섞어 8자 이상 입력해 주세요."
          {...field("password")}
        />
        <Field
          id="s-pw2"
          label="비밀번호 확인"
          type="password"
          placeholder="비밀번호를 한 번 더 입력하세요"
          autoComplete="new-password"
          {...field("passwordConfirm")}
        />
        <div className="pt-2">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-md border border-primary bg-primary text-base font-bold text-surface hover:bg-primary-hover disabled:cursor-default"
          >
            가입하기
          </button>
        </div>
      </form>
      <p className="m-0 mt-6 border-t border-line pt-5 text-center text-sm text-ink-muted">
        이미 회원이신가요?{" "}
        <Link href="/login" className="font-bold text-primary hover:text-primary-hover">
          로그인
        </Link>
      </p>
    </>
  );
}

type FieldProps = {
  id: string;
  label: string;
  type: "email" | "text" | "password";
  placeholder: string;
  autoComplete: string;
  hint?: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  extra?: React.ReactNode;
};

// 입력창 하나. 오류가 있으면 아이콘과 문구를, 없으면 안내 문구를 입력창 아래에 보인다(plan.md 3절 "입력창 오류 표시").
function Field({ id, label, type, placeholder, autoComplete, hint, value, error, onChange, extra }: FieldProps) {
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-bold text-ink">
        {label}
      </label>
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={`block h-11 w-full rounded-md border bg-surface px-3.5 text-md text-ink placeholder:text-ink-subtle ${error ? "border-danger ring-1 ring-danger" : "border-field"}`}
      />
      {error ? (
        <p id={`${id}-err`} className="m-0 mt-2 flex items-start gap-1.5 text-xs text-danger">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5.5" />
            <path d="M12 16.5h.01" />
          </svg>
          <span>{error}</span>
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="m-0 mt-2 text-xs text-ink-muted">
            {hint}
          </p>
        )
      )}
      {extra}
    </div>
  );
}
