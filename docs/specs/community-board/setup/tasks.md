# 작업: 커뮤니티 게시판 세팅

- 입력: plan.md, `docs/tech-stack.md`, `docs/decisions/`

## 형식

`- [ ] T001 [P] 설명과 파일 경로`

- `[P]`: 다른 파일을 다루고 앞선 작업에 의존하지 않아 병렬로 할 수 있습니다.
- 도구를 하나 설정할 때마다 실제로 실행해 확인하고, 명령과 결과를 progress.md 로그에 남깁니다.

## 1단계: 확인

- [X] T001 계약을 하나로 모으는 방법(plan.md "확인할 결정" 1)을 저장소 밖에서 예시 계약으로 실행해 확인합니다. oapi-codegen과 openapi-typescript가 모두 생성에 성공해야 합니다

## 2단계: 루트와 DB

- [X] T002 PostgreSQL 18 컨테이너와 테스트 DB 생성 스크립트를 만듭니다 `compose.yaml`, `scripts/db-init/`. `docker compose up -d --wait` 뒤 두 DB에 접속되는지 확인합니다

## 3단계: 백엔드

- [X] T003 Go 모듈과 런타임 의존성(pgx)을 만듭니다 `backend/go.mod`
- [X] T004 개발 도구 네 개를 등록합니다 `backend/tools.mod`. 도구마다 `go tool -modfile=tools.mod <도구> version`(또는 동등한 명령)이 성공하는지 확인합니다
- [X] T005 빈 서버를 만듭니다 `backend/cmd/server/main.go`. DB에 연결하지 못하면 시작하지 않고, 연결되면 8080에서 모든 요청에 404를 줍니다
- [X] T006 goose 마이그레이션 폴더를 만들고 테스트 DB에 `goose up`이 성공하는지 확인합니다 `backend/db/migrations/`
- [X] T007 sqlc 설정과 생성 지시어를 만듭니다 `backend/sqlc.yaml`, `backend/internal/db/generate.go`
- [X] T008 계약 진입 파일과 oapi-codegen 생성 설정을 만듭니다 `docs/specs/community-board/contracts/openapi.yaml`, `backend/internal/api/`. 경로는 비워 둡니다
- [X] T009 golangci-lint 설정을 만들고 빈 코드에서 통과하는지 확인합니다 `backend/.golangci.yml`

## 4단계: 프론트엔드

- [X] T010 `create-next-app` 권장 기본값으로 앱을 만들고, 예시 페이지를 빈 `<main>`으로 줄입니다 `frontend/`
- [X] T011 생성된 지시 파일을 루트 AGENTS.md와 충돌하지 않게 정리합니다 `frontend/AGENTS.md`, `frontend/CLAUDE.md`
- [X] T012 `/api` rewrites를 설정합니다 `frontend/next.config.ts`
- [X] T013 openapi-fetch와 openapi-typescript를 설치하고 타입 생성 스크립트를 만듭니다 `frontend/package.json`, `frontend/lib/api/schema.gen.ts`
- [X] T014 Vitest와 React Testing Library를 설정합니다 `frontend/vitest.config.mts`
- [X] T015 Playwright와 스모크 테스트를 만듭니다 `frontend/playwright.config.ts`, `frontend/e2e/smoke.spec.ts`. 테스트를 먼저 쓰고, 백엔드 없이 실행하면 `/api` 확인이 실패하는 것을 봅니다

## 5단계: 검증 명령과 문서

- [X] T016 검증 명령을 만듭니다 `scripts/check.sh`. 빈 상태에서 exit code 0으로 끝나는지 확인합니다
- [X] T017 검증 명령과 실행 방법을 AGENTS.md에 적습니다
- [X] T018 `docs/tech-stack.md`의 "뼈대 생성 시 확정" 버전을 실제 버전으로 바꾸고, 버전의 원본을 의존성 파일로 바꿉니다. `harness/tech-stack/README.md`를 따릅니다

## 6단계: CI (2026-12-14 추가)

- [X] T019 CI에서 Playwright가 HTML 보고서를 남기게 합니다 `frontend/playwright.config.ts`. `CI=1`로 실행하면 `frontend/playwright-report/`가 생기는지 확인합니다
- [X] T020 CI 워크플로를 만듭니다 `.github/workflows/check.yml`. draft PR에서 `check`가 통과하는지 확인합니다
- [X] T021 임시 실패 커밋으로 `check` 실패와 `playwright-report` artifact 업로드를 확인하고, 되돌리는 커밋을 push합니다
- [X] T022 AGENTS.md 검증 명령에 CI 줄을 더합니다
- [X] T023 첫 CI에서 `check`가 걸린 시간을 `harness/progress.md`에 적습니다

## 7단계: CI 문서 전용 빠른 경로 (2026-12-15 추가)

- [X] T024 `.github/workflows/check.yml`에 `concurrency`, `fetch-depth: 2`, 판정 단계, 검증 단계의 `if`를 더합니다. 판정 셸을 임시 저장소의 머지 커밋 여덟 경우(plan.md "판단")에 실행해 결과를 확인합니다
- [X] T025 AGENTS.md 검증 명령의 CI 줄에 문서 전용 빠른 경로를 더합니다
- [X] T026 draft PR에서 `check`가 전체를 돌고 통과하는지, 판정 단계 로그가 전체 실행인지 확인합니다. 커밋 두 개를 연달아 push해 앞선 실행이 cancelled가 되는지 확인합니다

## 8단계: worktree 실행과 검증 잠금 (2026-12-15 추가)

- [X] T027 `compose.yaml`에 `name: loop-harness`를 넣고, plan.md "확인할 결정"에서 정한 대로 bind mount를 처리합니다 `compose.yaml`. `docker compose ls`, `docker volume ls`로 프로젝트와 볼륨이 그대로인지 확인합니다
- [X] T028 `scripts/check.sh`에 잠금을 둡니다. 동시 실행, 남은 잠금, `INT`를 확인합니다
- [X] T029 AGENTS.md 검증 명령을 고칩니다
- [X] T030 worktree에서 `scripts/check.sh`가 컨테이너를 다시 만들지 않고 통과하는지, 그동안 공유 체크아웃의 실행이 기다리는지 확인합니다. draft PR에서 `check`가 통과하는지 확인합니다

## 9단계: frontend 테스트 규칙 (2026-12-15 추가)

- [X] T031 eslint-plugin-playwright, eslint-plugin-better-tailwindcss를 `frontend` devDependencies에 넣습니다. ADR-0010이 수락되면 인덱스와 `docs/tech-stack.md` "개발 도구" 표에 반영합니다
- [X] T032 `frontend/eslint.config.mjs`에 `playwright.configs["flat/recommended"]`를 `e2e/**`로 넣고, `npm run lint`가 오류와 경고 없이 통과하게 e2e를 고칩니다
- [X] T033 `post-write.spec.ts` `gotoForm`을 "글쓰기" 클릭 경로로 바꾸고, 조회수 확인 3곳(`post-write.spec.ts` 2곳, `login.spec.ts` 1곳)에 이유가 적힌 disable 주석을 둡니다. `--repeat-each 10`으로 확인합니다
- [X] T034 `app/globals.css` `@theme`에 줄 높이 토큰을 더하고 `post-form.tsx`의 `leading-[1.7]`을 바꿉니다. `no-restricted-classes`로 임의 값을 막고, 일부러 넣은 임의 값과 괄호 형태로 실패를 확인한 뒤 되돌립니다. `frontend/AGENTS.md` 스타일 문장을 바꿉니다
- [X] T035 `follow-ups.md`의 세 항목 상태를 "처리함(<PR>)"으로 바꿉니다
- [X] T036 `scripts/check.sh` exit 0, draft PR에서 `check`가 통과하는지 확인합니다

## 10단계: CI 문서 전용 main push (2026-12-17 추가)

- [X] T037 `.github/workflows/check.yml` 판정 단계에 push 판정(`PUSH_BEFORE`와 `HEAD^1` 비교)을 넣고 머리 주석을 고칩니다. Ruby YAML 파싱으로 구조를 확인하고, 판정 셸을 임시 저장소에서 plan.md "판단"의 push 여섯 경우와 pull_request 아홉 경우로 실행합니다
- [X] T038 AGENTS.md 검증 명령의 CI 줄을 고칩니다
- [X] T039 `scripts/check.sh` exit 0, draft PR에서 `check`가 전체를 돌고 통과하는지 확인합니다

## 11단계: npm 새 버전의 설치 유예 (2026-12-30 추가)

- [X] T040 `frontend/.npmrc`를 만들고, `frontend/`의 복사본에서 `npm ci`와 새 버전 설치가 docs ADR-0012 "확인 방법"대로 되는지 확인합니다
- [X] T041 `docs/commands.md`와 `docs/tech-stack.md`에 설치 유예를 적습니다
- [X] T042 `scripts/check.sh` exit 0, 코드 리뷰(harness ADR-0032), draft PR의 `check` 통과를 확인합니다

## 의존성과 실행 순서

- 확인 → 루트와 DB → 백엔드 → 프론트엔드 → 검증 명령과 문서 → CI → CI 문서 전용 빠른 경로 → worktree 실행과 검증 잠금 → frontend 테스트 규칙 → CI 문서 전용 main push
- T039는 T037, T038을 씁니다.
- T032, T034는 T031의 플러그인을 씁니다. T032와 T034는 같은 `eslint.config.mjs`를 고치므로 차례로 합니다. T033은 T032의 린트로 확인합니다.
- T030은 T027, T028을 씁니다.
- T026은 T024의 워크플로를 씁니다.
- T020은 T019의 보고서 경로를 씁니다. T021은 T020의 워크플로를 씁니다.
- T008은 T001의 결과를 따릅니다. T013은 T008의 계약 진입 파일을 씁니다. T015는 T005의 빈 서버를 씁니다.
- 백엔드와 프론트엔드는 T008 이후로는 서로 다른 파일을 다루지만, `scripts/check.sh`에서 한데 검증하므로 차례로 합니다.

## 완료 정의

<!-- 각 항목은 실행한 명령과 출력(또는 그 요약과 exit code)을 증거로 남깁니다. -->

- [X] 빈 상태에서 `scripts/check.sh`가 exit code 0으로 끝납니다
- [X] 검증 명령을 AGENTS.md에 적었습니다
- [X] `docs/tech-stack.md`의 "뼈대 생성 시 확정" 버전을 실제 버전으로 바꾸고, 버전의 원본을 의존성 파일로 바꿨습니다
- [X] 위 항목마다 실행한 명령과 출력을 증거로 남겼습니다
- [X] 사용자가 확인했습니다

CI 추가 (2026-12-14):

- [X] draft PR에서 `check`가 통과합니다
- [X] `check`가 실패하면 `playwright-report` artifact가 올라갑니다
- [X] AGENTS.md 검증 명령에 CI 줄을 더했습니다
- [X] 위 항목마다 실행한 명령과 출력을 증거로 남겼습니다
- [X] 사용자가 확인했습니다

CI 문서 전용 빠른 경로 (2026-12-15):

- [X] 판정 셸이 문서만 바뀐 경우에만 건너뛰고, 나머지 경우에는 단계가 실패하지 않고 전체를 돕니다(로컬 시뮬레이션)
- [X] draft PR에서 `check`가 전체를 돌고 통과합니다
- [X] 같은 PR에 연달아 push하면 앞선 실행이 cancelled가 됩니다
- [X] AGENTS.md 검증 명령의 CI 줄을 고쳤습니다
- [X] 위 항목마다 실행한 명령과 출력을 증거로 남겼습니다
- [X] 사용자가 확인했습니다

worktree 실행과 검증 잠금 (2026-12-15):

- [X] 공유 체크아웃의 Compose 프로젝트 이름과 볼륨이 그대로이고, `scripts/check.sh`가 exit code 0으로 끝납니다
- [X] `scripts/check.sh`를 함께 실행하면 뒤의 실행이 기다렸다가 돌고, 둘 다 exit code 0으로 끝납니다
- [X] 잠금을 잡은 프로세스가 없으면 잠금을 지우고 진행합니다
- [X] worktree에서 `scripts/check.sh`가 컨테이너를 다시 만들지 않고 exit code 0으로 끝납니다
- [X] draft PR에서 `check`가 통과합니다
- [X] AGENTS.md 검증 명령을 고쳤습니다
- [X] 위 항목마다 실행한 명령과 출력을 증거로 남겼습니다
- [X] 사용자가 확인했습니다

frontend 테스트 규칙 (2026-12-15):

- [X] `scripts/check.sh`가 exit code 0으로 끝납니다
- [X] `frontend/e2e`에 `networkidle`이 없거나, 남은 곳마다 이유가 적힌 disable 주석이 있습니다
- [X] `frontend/app`에 임의 값 클래스가 없고, 일부러 넣은 임의 값이 린트에서 실패하는 것을 확인한 뒤 되돌렸습니다
- [X] `frontend/AGENTS.md`가 200줄 이하입니다
- [X] draft PR에서 `check`가 통과합니다
- [X] 위 항목마다 실행한 명령과 출력을 증거로 남겼습니다
- [X] 사용자가 확인했습니다

CI 문서 전용 main push (2026-12-17):

- [X] 판정 셸이 push에서는 `before`가 `HEAD^1`과 같고 문서만 바뀐 경우에만 건너뛰고, 나머지 경우에는 단계가 실패하지 않고 전체를 돕니다. pull_request 판정은 바뀌지 않습니다(로컬 시뮬레이션)
- [X] draft PR에서 `check`가 전체를 돌고 통과합니다
- [X] 워크플로 머리 주석과 AGENTS.md 검증 명령의 CI 줄을 고쳤습니다
- [X] 위 항목마다 실행한 명령과 출력을 증거로 남겼습니다
- [X] 사용자가 확인했습니다

npm 새 버전의 설치 유예 (2026-12-30):

- [X] 7일이 지난 버전만 새로 설치되고, 기존 락 파일의 `npm ci`는 그대로 성공합니다
- [X] 코드 리뷰를 받고 처리했습니다
- [X] draft PR에서 `check`가 통과합니다
- [X] 위 항목마다 실행한 명령과 출력을 증거로 남겼습니다(docs ADR-0012, progress.md)
- [X] 사용자가 확인했습니다
