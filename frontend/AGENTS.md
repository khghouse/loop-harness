<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# frontend

- 루트 `AGENTS.md`의 규칙을 함께 따릅니다. 위 블록은 `next dev`가 다시 써 넣으므로 고치지 않습니다.
- 기준: 설치된 버전의 Next.js 문서(`node_modules/next/dist/docs/`)와 `eslint-config-next`. 린트가 판정합니다.
- 아래는 기준이 정하지 않았거나, 이 프로젝트가 따로 정한 것입니다. 작성 규칙은 `harness/conventions/README.md`.

## 폴더 역할

- `app/`: 라우팅 파일(`page.tsx`, `layout.tsx`, `not-found.tsx`)과 그 경로에서만 쓰는 컴포넌트.
- `app/_components/`: 여러 경로에서 쓰는 화면 컴포넌트.
- `lib/`: 화면이 아닌 코드(API 클라이언트, 계산, 형식 변환). `lib/api/schema.gen.ts`는 생성 코드라 고치지 않습니다.
- 단위 테스트는 대상 옆 `*.test.ts(x)`, E2E는 `e2e/`.

## 규칙

- Server Component를 기본으로 합니다. `'use client'`는 상태, 이벤트, 브라우저 API가 필요한 가장 작은 컴포넌트에만 붙입니다.
- 데이터는 Server Component(`page.tsx`)에서 가져와 props로 넘깁니다. Client Component에서는 데이터를 가져오지 않습니다.
- 새 `page.tsx`와 `not-found.tsx`에는 `AccountSync`(`app/_components/account-sync.tsx`)를 둡니다. 머리글은 링크로 옮길 때 서버가 다시 그리지 않아, 빠뜨리면 로그인 상태가 예전 것으로 남습니다.
- 스타일은 Tailwind 클래스와 `app/globals.css`의 `@theme` 토큰만 씁니다. 시안 값이 토큰에 없으면 `@theme`에 토큰을 더합니다.
- 화면은 디자인 시안(`docs/references/design/<project>/`)을 따릅니다. 문구는 시안과 `plan.md`의 것을 그대로 씁니다.
- 시안의 `label`, `aria-*` 속성을 빼지 않습니다.
- 파일명은 kebab-case.

## 테스트

- `lib/` 함수와 동기 컴포넌트는 Vitest와 React Testing Library로 테스트합니다.
- 데이터를 가져오는 async Server Component는 E2E로 테스트합니다. Vitest가 지원하지 않습니다(Next.js 문서 "Testing").
- E2E 데이터는 `e2e/` 도우미로 E2E DB에 직접 넣습니다. 같은 DB를 쓰므로 직렬로 실행합니다.
- 요소는 역할과 이름(`getByRole`)으로 찾습니다.
