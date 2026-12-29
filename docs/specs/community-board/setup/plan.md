# 세팅 계획: 커뮤니티 게시판

- 작성: 2026-11-29, 구현 역할
- 입력: `docs/tech-stack.md`, `docs/decisions/` ADR-0001~0007, `harness/specs/setup/README.md`
- 상태: 완료(2026-11-30), CI 추가 완료(2026-12-14), CI 문서 전용 빠른 경로 완료(2026-12-15), worktree 실행과 검증 잠금 완료(2026-12-15), frontend 테스트 규칙 완료(2026-12-15), CI 문서 전용 main push 완료(2026-12-17)

## 목표

기능 명세를 쓰기 전에 공통 뼈대를 세웁니다. 빈 상태에서 DB, 빈 서버, 빈 화면, 코드 생성, 린트, 테스트가 명령 하나로 돌아가게 합니다.
테이블, API 경로, 화면은 만들지 않습니다.

## 저장소 구성

- 한 저장소에 `backend/`(Go 모듈)와 `frontend/`(Next.js 앱)를 둡니다 (ADR-0001).
- 로컬 PostgreSQL은 루트의 `compose.yaml`로 띄웁니다 (ADR-0002). 개발 DB와 테스트 DB를 한 컨테이너에 따로 만듭니다.
- 검증 명령은 루트의 `scripts/check.sh` 하나로 모읍니다. 새 도구(make 등)를 들이지 않으려고 bash 스크립트로 합니다.

## 도구와 버전

버전은 2026-11-29에 조회한 최신 안정 버전입니다. 세팅이 끝나면 버전의 원본은 아래 "원본" 열의 파일이 됩니다.

| 도구 | 버전 | 원본 | 설치 방식 |
|---|---|---|---|
| Go | 1.27 (로컬 1.27.1) | `backend/go.mod`의 `go` 지시어 | 로컬 설치 |
| pgx | v5.13.0 | `backend/go.mod` | 런타임 의존성 |
| `github.com/oapi-codegen/runtime` | v1.9.1 | `backend/go.mod` | 생성 코드가 import할 때만 (ADR-0006) |
| sqlc | v1.31.1 | `backend/tools.mod` | `go tool -modfile=tools.mod` |
| goose | v3.30.2 | `backend/tools.mod` | 같음 |
| oapi-codegen | v2.9.0 | `backend/tools.mod` | 같음 |
| golangci-lint | v2.15.0 | `backend/tools.mod` | 같음 |
| PostgreSQL | 18 (18.7) | `compose.yaml`의 이미지 태그 | Docker 이미지 `postgres:18-alpine` |
| Node.js | 26 | `.node-version` | fnm |
| Next.js, React, TypeScript, Tailwind CSS, ESLint | `create-next-app` 16.4.6이 설치하는 버전 | `frontend/package.json` | `create-next-app` 권장 기본값 |
| openapi-fetch | 0.17.0 | `frontend/package.json` | npm 의존성 |
| openapi-typescript | 7.13.0 | `frontend/package.json` | npm 개발 의존성 |
| Vitest, React Testing Library | Vitest 5.1.2 | `frontend/package.json` | npm 개발 의존성 |
| Playwright | 1.65.1 | `frontend/package.json` | npm 개발 의존성 |

판단:

- **PostgreSQL 18:** 19.0이 나왔지만 갓 나온 메이저 버전입니다. sqlc의 SQL 파서가 19를 지원하는지 확인하지 못했습니다. 18로 시작하고, 올릴 때 다시 확인합니다.
- **개발 도구는 `tools.mod`로 분리:** `go tool`을 `go.mod`에 등록하면 도구 네 개의 의존성이 앱 모듈의 의존성 그래프에 섞입니다. 별도 modfile에 두면 `backend/go.mod`에는 런타임 의존성만 남아 ADR-0006의 확인 방법("직접 의존성 중 tech-stack에 없는 것이 없다")을 그대로 쓸 수 있습니다.
- **openapi-fetch는 이 단계에서 설치만 합니다.** 호출 코드는 첫 기능에서 씁니다.

## 디렉터리 구조

```
compose.yaml                    # PostgreSQL 18. 개발 DB와 테스트 DB
scripts/
  check.sh                      # 검증 명령
  db-init/                      # 컨테이너 첫 기동 때 테스트 DB와 E2E DB를 만드는 SQL
backend/
  go.mod, go.sum                # 런타임 의존성
  tools.mod, tools.sum          # 개발 도구
  .golangci.yml                 # golangci-lint v2 설정
  sqlc.yaml
  generate.go                   # go:generate 지시어 (sqlc, oapi-codegen)
  cmd/server/main.go            # 빈 ServeMux. 시작할 때 DB 연결을 확인하고 listen합니다
  db/migrations/                # goose SQL 마이그레이션 (비어 있음)
  db/queries/                   # sqlc 쿼리 (비어 있음)
  internal/db/                  # sqlc 생성 코드
  internal/api/                 # oapi-codegen 생성 코드
frontend/                       # create-next-app 권장 기본값 (App Router, TypeScript, Tailwind, ESLint)
  next.config.ts                # /api 요청을 Go 서버로 넘기는 rewrites
  vitest.config.mts
  playwright.config.ts          # webServer로 백엔드와 프론트엔드를 띄웁니다
  e2e/smoke.spec.ts             # 빈 화면과 /api 연결 확인
  src/api/schema.gen.ts         # openapi-typescript 생성 타입
docs/specs/community-board/contracts/
  openapi.yaml                  # 코드 생성의 진입 파일. 리소스 파일의 경로를 $ref로 모읍니다 (아래 "확인할 결정" 1)
```

## 연결 방식

- **포트:** PostgreSQL 5432, Go 서버 8080, Next.js 3000.
- **환경 변수:** Go 서버는 `DATABASE_URL`, `PORT`를 읽습니다. Next.js는 `API_ORIGIN`(기본 `http://localhost:8080`)을 읽습니다.
- **`/api` 경로:** 브라우저는 `/api/...`를 호출하고, Next.js rewrites가 `http://localhost:8080/...`로 넘깁니다. Go 서버는 계약의 경로(`/posts` 등)를 그대로 받습니다. 계약의 `servers`는 `/api`로 둡니다 (ADR-0003).
- **빈 서버의 확인:** 라우트가 없으므로 Go 서버는 모든 요청에 404를 줍니다. 스모크 테스트는 `/api/` 아래 요청이 Go 서버의 404 응답을 받는지로 연결을 확인합니다. 상태 확인용 경로는 계약에 없으므로 만들지 않습니다.
- **빈 화면:** `create-next-app`의 예시 페이지를 빈 `<main>`으로 줄입니다. 화면은 기능 명세에서 만듭니다.

## 검증 명령

`scripts/check.sh`가 아래를 순서대로 실행하고, 하나라도 실패하면 0이 아닌 exit code로 끝납니다.

1. PostgreSQL 기동: `docker compose up -d --wait`
2. 백엔드
   - 포맷: `gofmt -l`의 출력이 비어 있습니다
   - 정적 분석과 린트: `go vet ./...`, `golangci-lint run`
   - 생성 코드: `go generate ./...` 뒤 `git diff --exit-code`와 추적되지 않은 생성 파일이 없습니다 (ADR-0004)
   - 마이그레이션: 테스트 DB에 `goose up`
   - 테스트: `go test ./...` (`DATABASE_URL`은 테스트 DB)
   - 빌드: `go build ./...`
3. 프론트엔드
   - 생성 타입: openapi-typescript 실행 뒤 `git diff --exit-code`
   - 린트와 타입 검사: `npm run lint`, `tsc --noEmit`
   - 단위 테스트: `vitest run` (빈 상태를 위해 `--passWithNoTests`)
   - 빌드: `npm run build`
   - E2E: `playwright test` (스모크 테스트)

이 명령을 AGENTS.md에 적습니다.

## 확인할 결정

사용자 확인이 필요한 항목입니다. 확인을 받은 뒤 실행합니다.

1. **계약 파일을 하나로 모으는 방법.** ADR-0009는 리소스마다 파일 하나를 두고 "코드 생성 입력이 `contracts/` 폴더 하나로 정해진다"고 했지만, oapi-codegen과 openapi-typescript는 파일 하나를 입력으로 받습니다.
   - (제안) `contracts/openapi.yaml`을 진입 파일로 두고, 리소스 파일의 경로를 `$ref`로 모읍니다. 새 도구가 없습니다. 두 생성기가 외부 파일 참조를 처리하는지는 저장소 밖(scratchpad)에서 예시 계약으로 먼저 실행해 확인합니다. 안 되면 멈추고 다시 묻습니다.
   - 리소스 파일마다 따로 생성합니다. 서버 인터페이스와 패키지가 리소스 수만큼 생깁니다.
   - 번들 도구(예: Redocly CLI)를 더합니다. 새 ADR이 필요합니다.
2. **PostgreSQL 18.** 19가 아니라 18로 시작합니다(위 "판단").
3. **Go 모듈 경로.** `backend/go.mod`의 모듈 경로를 `community-board/backend`로 합니다. 외부에서 가져다 쓰는 모듈이 아니므로 도메인을 붙이지 않습니다.

## 확인하지 못한 것

실행하면서 확인하고 결과를 `progress.md` 로그에 남깁니다.

- sqlc가 쿼리 파일 없이 `generate`를 통과하는지, oapi-codegen이 경로가 비어 있는 계약으로 생성하는지. 실패하면 빈 상태에서는 해당 생성 단계를 건너뛰게 하고 그 조건을 `check.sh`에 적습니다.
- golangci-lint v2.15를 `go tool`로 실행할 때의 문제. golangci-lint 문서는 바이너리 설치를 권합니다. 문제가 생기면 대안을 정리해 묻습니다.
- `create-next-app` 16.4.6이 만드는 지시 파일(`frontend/AGENTS.md`, `frontend/CLAUDE.md`)의 내용. 루트 AGENTS.md와 충돌하지 않게 정리합니다.
- Docker 데몬은 현재 꺼져 있습니다. 실행 전에 Docker Desktop을 켜야 합니다.

## 실행하며 바뀐 것

실행 결과에 따라 위 계획과 달라진 부분입니다. 근거는 `progress.md` 로그에 있습니다.

- **계약 생성:** 진입 파일에서는 서버 코드만 만들고(`backend/internal/api/server.cfg.yaml`), 모델은 리소스 파일마다 같은 패키지에 따로 만듭니다(`models.cfg.yaml`). 진입 파일만으로는 다른 파일의 스키마 타입이 생성되지 않습니다. 리소스 파일을 더하는 방법은 `backend/internal/api/generate.go`의 주석에 있습니다.
- **생성 지시어 위치:** `backend/generate.go` 하나 대신 생성 코드가 들어가는 패키지에 둡니다: `backend/internal/api/generate.go`, `backend/internal/db/generate.go`.
- **빈 상태 처리:** sqlc는 쿼리 파일이 없으면 생성을 건너뛰고, goose는 `scripts/check.sh`에서 마이그레이션 파일이 없으면 건너뜁니다.
- **프론트엔드 구조:** `create-next-app` 권장 기본값은 `src/`를 쓰지 않습니다. 생성 타입은 `frontend/lib/api/schema.gen.ts`에 둡니다. `create-next-app`은 `frontend/CLAUDE.md`를 만들지 않아, 루트와 같은 방식으로 `@AGENTS.md` 한 줄을 두었습니다.
- **`@types/node`:** `create-next-app` 기본값 `^20`이 Vitest 5의 요구(`^22 || >=24`)와 충돌해, 런타임인 Node 26에 맞춰 `^26`으로 올렸습니다.
- **E2E 포트와 DB:** 개발 서버와 겹치지 않게 E2E는 프론트엔드 13000, 백엔드 18080을 씁니다. E2E 서버는 전용 DB `community_board_e2e`를 씁니다(2026-11-30 추가 수정, 처음에는 개발 DB를 썼습니다). 이미 있는 볼륨에서는 `scripts/check.sh`가 없는 테스트 DB와 E2E DB를 만듭니다.
- **검증 명령:** `gofmt`와 `go vet`은 golangci-lint(formatters의 gofmt, standard 묶음의 govet)로 검사합니다. 생성 코드 확인은 `git diff` 대신 생성 전후의 파일 해시를 비교합니다. 작업 트리가 깨끗하지 않아도 판정할 수 있습니다. `go mod tidy -diff`로 의존성 정리도 확인합니다.

## CI 추가 (2026-12-14)

- 입력: harness ADR-0019 "CI", `harness/integration/pr.md` "세팅 작업"과 "CI"
- 브랜치: `setup/ci`. 기준 브랜치 `main`

### 워크플로

`.github/workflows/check.yml` 하나에 job `check` 하나를 둡니다.

- 트리거: `main`으로 가는 `pull_request`, `main` `push`. 경로 필터를 두지 않습니다.
- `runs-on: ubuntu-24.04`, `permissions: contents: read`, `timeout-minutes: 30`
- 단계
  1. `actions/checkout`
  2. `actions/setup-go`: `go-version-file: backend/go.mod`. 모듈 캐시 키는 `backend/go.sum`, `backend/tools.sum`
  3. `actions/setup-node`: `node-version-file: .node-version`. npm 캐시 키는 `frontend/package-lock.json`
  4. `cd frontend && npm ci`, `npx playwright install --with-deps chromium`. 브라우저는 캐시하지 않습니다
  5. `scripts/check.sh`. 러너의 Docker로 `compose.yaml`의 PostgreSQL을 띄웁니다
  6. 실패하면 `frontend/playwright-report`를 artifact로 올립니다

외부 action은 full commit SHA로 고정합니다. 2026-12-14에 조회한 최신 릴리스입니다.

| action | 릴리스 | commit SHA |
|---|---|---|
| `actions/checkout` | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-go` | v7.1.0 | `d8cbb8045d7f43706b9177cceb36c1f91a6644d5` |
| `actions/setup-node` | v7.2.0 | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `actions/upload-artifact` | v7.0.2 | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |

### 판단

- **Playwright 보고서:** 지금 `reporter`는 `list`뿐이라 `playwright-report`가 생기지 않습니다. `CI` 환경 변수가 있을 때만 `html`(`open: "never"`)을 더합니다. workers는 이미 1입니다.
- **Go와 npm 캐시:** ADR-0019는 Playwright 브라우저만 캐시하지 않도록 정합니다. Go 모듈과 npm 캐시는 setup action의 기본 캐시를 씁니다. `scripts/check.sh`는 `node_modules`가 있으면 `npm ci`를 건너뛰므로, 워크플로에서 먼저 `npm ci`를 실행해도 두 번 설치하지 않습니다.
- **타임아웃 30분:** 로컬 `scripts/check.sh`가 몇 분 안에 끝나는 것을 기준으로 여유를 둔 값입니다(자체 판단). 첫 CI 시간을 보고 다시 정합니다.
- **실패 경로 확인:** artifact 업로드는 실패할 때만 돌기 때문에 통과하는 실행으로는 확인할 수 없습니다. E2E를 일부러 실패시키는 임시 커밋을 push해 `check` 실패와 artifact를 확인하고, 되돌리는 커밋을 push합니다.

### 문서

- `AGENTS.md` "검증 명령"에 CI 줄을 더합니다.
- 첫 CI에서 `check`가 걸린 시간을 `harness/progress.md`에 적습니다(ADR-0019 "확인 방법").

## CI 문서 전용 빠른 경로 (2026-12-15)

- 입력: harness ADR-0024, `harness/integration/pr.md` "세팅 작업"과 "CI"
- 브랜치: `setup/ci-docs-fast-path`. 기준 브랜치 `main`

### 워크플로

`.github/workflows/check.yml`의 트리거, job 이름 `check`, `permissions`, 러너, 타임아웃, 외부 action의 고정 SHA는 그대로 둡니다. 바꾸는 것은 다음과 같습니다.

- 워크플로에 `concurrency`를 둡니다. `group: ${{ github.workflow }}-${{ github.head_ref || github.run_id }}`, `cancel-in-progress: true`
- `actions/checkout`에 `fetch-depth: 2`를 줍니다
- checkout 다음에 판정 단계(`id: changes`)를 둡니다. 아래 조건을 모두 만족할 때만 출력 `docs_only=true`를 내고, 건너뛰는 이유와 파일 목록을 로그에 남깁니다
  - `GITHUB_EVENT_NAME`이 `pull_request`입니다
  - `git diff --no-renames --name-only HEAD^1 HEAD`가 성공하고, 결과가 비어 있지 않습니다
  - 모든 줄이 `.md`로 끝납니다
- setup-go, setup-node, 의존성과 Playwright 설치, 검증 명령 단계에 `if: steps.changes.outputs.docs_only != 'true'`를 둡니다. 보고서 단계는 `failure()`일 때만 돌므로 그대로 둡니다

### 판단

- **판정 결과의 기본값은 전체 실행입니다.** 조건을 `!= 'true'`로 써서, 판정 단계가 출력을 내지 못해도 검증 단계가 돕니다. 판정 셸은 실패하지 않게 씁니다. 기본 셸이 `bash -eo pipefail`이라 `git diff`가 실패하면 단계가 실패하고, 상태 함수가 없는 `if`에는 `success()`가 붙어 뒤의 검증 단계가 skipped가 된 채 job이 실패하기 때문입니다. `git diff`가 실패하면 이유를 로그에 남기고 `docs_only=false`로 끝냅니다. `grep`은 `if` 조건 안에서만 써서 일치가 없을 때의 exit 1이 단계를 멈추지 않게 합니다. `continue-on-error`는 실패를 가리므로 쓰지 않습니다. git이 따옴표로 감싸는 파일 이름(한글처럼 ASCII가 아닌 문자나 따옴표가 든 이름)은 `.md"`로 끝나 문서로 보지 않으므로 전체를 돕니다. 틀리는 쪽이 전체 실행이 되게 했습니다.
- **rename 감지를 끕니다.** `git diff`는 rename 감지가 기본으로 켜져 있어, 코드 파일을 `.md`로 옮기면 `--name-only`가 `.md` 하나만 냅니다. 그러면 코드 삭제가 가려져 문서만 바뀐 것으로 판정됩니다. `--no-renames`를 주면 옛 경로와 새 경로가 모두 나옵니다. ADR-0024의 "PR 전체에서 바뀐 파일"을 지키는 옵션입니다.
- **판정 셸은 워크플로에 둡니다.** ADR-0024가 "셸 한 줄"로 정했습니다. 별도 스크립트로 빼지 않습니다.
- **판정 확인은 로컬 시뮬레이션과 실제 CI로 나눕니다.** 이 PR은 `check.yml`을 바꾸므로 판정은 전체 실행입니다. 문서만 바꾼 PR의 건너뛰기는 머지 전에 실제 CI로 볼 수 없습니다. `pull_request` 실행은 PR을 main에 합친 커밋의 워크플로를 쓰므로, 새 워크플로를 담은 PR은 언제나 `.yml`을 바꾼 PR이기 때문입니다. 그래서 머지 전에는 판정 셸을 임시 저장소의 머지 커밋(문서만, 문서와 코드, 바뀐 파일 없음, 계약 `.yaml`만, 따옴표로 감싸는 이름, 코드 파일을 `.md`로 rename, 코드 파일만 삭제, 깊이 1 clone이라 `HEAD^1`이 없음)에 실행해 확인합니다. 문서만인 경우만 건너뛰고, 나머지는 단계가 실패하지 않고 전체 실행이어야 합니다. 실제 CI의 건너뛰기와 main push 확인은 머지 뒤 ADR-0024 "확인 방법"으로 합니다.
- **concurrency 확인:** 이 PR에 커밋 두 개를 연달아 push해 앞선 실행이 cancelled가 되는지 봅니다. 첫 실행이 끝나기 전(약 3분 안)에 두 번째를 push하고, `gh run list --branch setup/ci-docs-fast-path`의 conclusion을 증거로 남깁니다.

### 문서

- `AGENTS.md` 검증 명령의 CI 줄에 "문서(`.md`)만 바꾼 PR은 검증 단계를 건너뜁니다"를 더합니다.

## worktree 실행과 검증 잠금 (2026-12-15)

- 입력: harness ADR-0025 "세팅 작업으로 넣을 요구 사항", `harness/integration/pr.md` "세팅 작업"
- 브랜치: `setup/check-lock`. 기준 브랜치 `main`

### 바꾸는 것

- `compose.yaml` 맨 위에 `name: loop-harness`를 둡니다. 지금 프로젝트 이름(`docker compose ls`: `loop-harness`)과 같으므로 공유 체크아웃의 컨테이너와 볼륨(`loop-harness_db-data`)은 그대로입니다.
- `scripts/check.sh`에 잠금을 둡니다. 저장소 루트로 `cd`한 직후, PostgreSQL 기동 전에 잡습니다.
  - 잠금: `$(git rev-parse --git-common-dir)/check.lock`. 모든 worktree가 같은 경로를 봅니다.
  - 잡기: `ln -s <PID> check.lock`. 심볼릭 링크는 만들기와 PID 기록이 한 번에 원자적으로 끝나고, 이미 있으면 실패합니다. macOS에는 `flock`이 없습니다.
  - 기다리기: 잠금이 있고 그 PID의 프로세스가 살아 있으면(`kill -0`) "다른 실행(PID)이 끝나기를 기다립니다"를 한 번 출력하고 2초마다 다시 잡아 봅니다. 시간 제한은 두지 않습니다.
  - 정리: 그 PID의 프로세스가 없으면 "남은 잠금을 지웁니다"를 출력하고, 링크가 아직 같은 PID를 가리킬 때만 지운 뒤 다시 잡습니다.
  - 해제: `EXIT` trap에서 링크가 자기 PID를 가리킬 때만 지웁니다. `INT`, `TERM`을 받으면 exit해서 `EXIT` trap이 돌게 합니다.
- `AGENTS.md` 검증 명령의 "전체 검증" 줄에 "한 번에 하나만 실행되고, 다른 실행이 있으면 기다립니다"를, "DB" 줄에 "어느 worktree에서 실행해도 같은 컨테이너와 볼륨을 씁니다(`compose.yaml`의 `name`)"를 더합니다(harness ADR-0025).

### 판단

- **잠금이 틀리는 쪽은 기다림입니다.** PID가 재사용되어 다른 프로세스가 같은 PID를 쓰면, 그 프로세스가 끝날 때까지 기다립니다. 두 실행이 함께 도는 쪽으로는 틀리지 않습니다. 남은 잠금을 두 실행이 함께 정리하는 경우는 링크가 같은 PID를 가리키는지 다시 보고 지우고, 지운 뒤에도 `ln -s`가 원자적이라 하나만 잡습니다.
- **CI에서도 같은 코드가 돕니다.** 러너는 새 checkout이라 잠금이 없고 바로 잡습니다. CI 전용 분기를 두지 않습니다.

### 확인할 결정

1. **다른 worktree에서 실행하면 컨테이너가 다시 만들어집니다.** `name: loop-harness`를 넣은 `compose.yaml`을 다른 폴더에서 `docker compose up -d --wait --dry-run`으로 실행하면 `Container loop-harness-db-1 Recreate`가 나옵니다. 같은 폴더에서는 나오지 않습니다. `./scripts/db-init` bind mount의 절대 경로가 폴더마다 달라 Compose가 설정이 바뀐 것으로 봅니다. 볼륨은 그대로라 데이터는 남지만, 공유 체크아웃과 worktree를 오갈 때마다 PostgreSQL이 몇 초 내려가고, 그때 떠 있는 개발 서버나 QA 앱의 DB 연결이 끊깁니다. ADR-0025는 통합 검증 QA 앱과 결함 수정 worktree의 `scripts/check.sh`가 함께 도는 것을 전제로 합니다.
   - (제안) bind mount를 없앱니다. `scripts/db-init/`을 지우고, healthcheck 대상을 개발 DB(`-d community_board`)로 바꿉니다. 테스트 DB와 E2E DB는 지금도 `scripts/check.sh`가 없으면 만듭니다. 새 볼륨에서는 `scripts/check.sh`를 한 번 돌려야 두 DB가 생깁니다. healthcheck가 바뀌므로 공유 체크아웃에서도 처음 한 번은 다시 만들어집니다.
   - 그대로 둡니다. 폴더를 오갈 때마다 다시 만들어지는 것을 받아들입니다.
   - `scripts/check.sh`에서 `docker compose up --no-recreate`를 씁니다. 다시 만들지 않지만, `compose.yaml`을 고쳐도(이미지 버전 등) 컨테이너를 지우기 전까지 반영되지 않습니다.

### 확인 방법

- 공유 체크아웃: `docker compose ls`, `docker volume ls`로 프로젝트 이름과 볼륨이 그대로인지 봅니다. `scripts/check.sh` exit 0.
- 동시 실행: 공유 체크아웃에서 `scripts/check.sh` 두 개를 시차를 두고 띄웁니다. 두 번째가 기다림 메시지를 내고, 첫 번째가 끝난 뒤 시작해 둘 다 exit 0인지 봅니다.
- 남은 잠금: 끝난 프로세스의 PID로 `check.lock`을 만들고 실행해, 정리 메시지 뒤 exit 0인지 봅니다. 실행 중에 `INT`를 보내 잠금이 지워지는지 봅니다.
- worktree: 이 브랜치로 `.claude/worktrees/check-lock-test` worktree를 만들어 `scripts/check.sh`를 돌립니다. 컨테이너가 다시 만들어지지 않고(`docker compose up` 출력, 컨테이너 ID) exit 0인지, 그동안 공유 체크아웃의 실행이 기다리는지 봅니다. 확인 뒤 worktree를 지웁니다.
- CI: draft PR에서 `check`가 전체를 돌고 통과합니다.

## frontend 테스트 규칙 (2026-12-15)

- 입력: `docs/specs/community-board/follow-ups.md`의 "열림" 항목 가운데 줄 높이 토큰(D1), E2E 이동 경로, `networkidle` 세 건. `getMe` 항목은 범위 밖입니다.
- 브랜치: `setup/frontend-test-rules`. 기준 브랜치 `main`
- 결정: docs ADR-0010(accepted 2026-12-15).

### 바꾸는 것

1. **개발 도구.** `frontend` devDependencies에 eslint-plugin-playwright 2.12.3, eslint-plugin-better-tailwindcss 4.12.0(2026-12-15 `npm view`의 최신 안정 버전. peer: ESLint `>=8.40.0`, ESLint `^9` 와 Tailwind `^4.1.17`. 지금 ESLint 9.39.5, Tailwind 4.3.3)을 넣습니다. ADR-0010이 수락되면 `docs/tech-stack.md` "개발 도구" 표에 두 행을 더합니다.
2. **Playwright 린트.** `frontend/eslint.config.mjs`에 `playwright.configs["flat/recommended"]`를 `files: ["e2e/**"]`로 넣습니다. `npm run lint`가 오류와 경고 없이 통과하게 e2e를 고칩니다.
3. **`networkidle` 4곳.** follow-ups에는 3곳이라고 적었지만 `login.spec.ts:40`도 있습니다.
   - `post-write.spec.ts:32` `gotoForm`(하이드레이션 대기): `page.goto("/posts/new")` 대신 목록의 "글쓰기" 링크를 눌러 들어갑니다. `openForm`은 로그인 뒤 목록에서 "글쓰기"를 누르고, "제목은 50자..." 테스트의 두 번째 진입은 상세에서 "목록으로", "글쓰기"를 차례로 누릅니다. 클라이언트 이동으로 들어가면 하이드레이션이 끝난 앱에서 화면이 그려지므로 대기가 필요 없습니다.
   - `post-write.spec.ts:63`, `:90`, `login.spec.ts:40`: 조회수가 "더 오르지 않는다"를 확인합니다. 아래 "판단"대로 `// eslint-disable-next-line playwright/no-networkidle -- <이유>`로 남깁니다.
4. **E2E 이동 경로.** 규칙 문장은 `frontend/AGENTS.md`에 넣지 않습니다. 하네스 규칙(`harness/`)으로 올리기로 해 하네스 총괄 세션이 맡습니다(2026-12-15 사용자 결정, 총괄 세션 전달). 이 작업은 기존 E2E에서 원칙에 어긋나는 곳을 아래 "기존 E2E와 이동 경로 원칙"에 목록으로 둡니다. 원칙: 시나리오에 화면 이동이 있으면 E2E는 그 이동을 클릭과 뒤로 가기로 따르고, `page.goto`는 시작 화면과 주소를 직접 여는 것이 시나리오인 경우에만 씁니다. 2026-12-15 main에 머지된 harness ADR-0026(`harness/specs/feature/README.md` "완료 정의와 증거")이 기준입니다. 수용 시나리오에 연결한 테스트(각 기능 `tasks.md` "수용 시나리오와 테스트" 표)는 화면 이동을 사용자 조작으로 따르고, 시나리오 전 준비(로그인 상태, 데이터, 첫 화면 열기)는 지름길을 써도 됩니다.
5. **줄 높이 토큰과 Tailwind 린트.**
   - `app/globals.css`의 `@theme`에 `--leading-<이름>: 1.7`을 더하고, `app/posts/new/post-form.tsx:120`의 `leading-[1.7]`을 `leading-<이름>`으로 바꿉니다. 이름은 "확인할 결정" 2.
   - `eslint.config.mjs`에 better-tailwindcss의 `no-restricted-classes`를 error로 켭니다. 패턴은 문서 예시 `\[([^\[\]]*?)\](?!:)`(임의 값은 막고 임의 variant는 허용). Tailwind v4 CSS 진입점(`app/globals.css`)은 플러그인 설정 문서(`docs/settings/settings.md`)대로 넣습니다.
   - 괄호 형태(`leading-(--var)`)가 위 패턴에 잡히는지 시험해 결과를 로그에 적습니다. 잡히지 않으면 "확인할 결정" 4를 따릅니다.
   - `frontend/AGENTS.md`의 "색, 글꼴, 간격 값을 코드에 직접 쓰지 않습니다"를 "시안 값이 토큰에 없으면 `@theme`에 토큰을 더합니다"로 바꿉니다. 린트가 잡는 규칙은 문장으로 두지 않습니다(`harness/conventions/README.md` "담지 않는 것").
6. **follow-ups.** 세 항목의 상태를 "처리함(<PR>)"으로 바꿉니다.

### 판단

- **조회수 "더 오르지 않음" 3곳은 `networkidle`을 남깁니다.** 확인하는 것은 서버가 상세를 한 번만 그렸다는 것입니다(두 번째 요청이 없음). 다른 방법을 찾아봤습니다.
  - web assertion: 화면의 "조회 N"은 첫 렌더의 값이라, 뒤따른 요청이 DB만 올려도 화면은 그대로입니다. 기다릴 대상이 없습니다.
  - 요청 세기(`page.on("request")`): 브라우저가 보내는 문서와 RSC 요청은 셀 수 있지만, "더 오지 않는다"를 알려면 여전히 일정 시간 조용한지 기다려야 합니다. `networkidle`(500ms 동안 요청 없음)과 같은 것을 손으로 다시 만드는 셈입니다.
  - `waitForTimeout`: 고정 시간이라 더 나쁘고, `no-wait-for-timeout` 경고가 납니다.
  - 확인을 지우거나 뒤로 미루기: QC-013(로그인 뒤 조회수 2 오름), QC-003 같은 결함을 잡던 확인이라 약하게 만들지 않습니다.
- **`gotoForm`을 클릭으로 바꾸면 `logIn` 직후 목록이 하이드레이션 전일 수 있습니다.** 로그인은 `window.location.assign`으로 목록을 새로 불러오고, 머리글 닉네임은 서버가 그리므로 하이드레이션 전에도 보입니다. 이때 "글쓰기"를 누르면 링크가 문서 이동이 되어 작성 화면을 새로 불러오고, 하이드레이션 전에 입력할 수 있습니다. 첫 테스트(등록하면 새 글의 상세로...)가 이미 같은 경로로 CI를 통과하고 있지만, 바꾼 뒤 `npx playwright test e2e/post-write.spec.ts --repeat-each 10`과 CI로 확인합니다. 실패하면 멈추고 다시 묻습니다.

### 기존 E2E와 이동 경로 원칙

`frontend/e2e`의 `page.goto` 전체를 위 4의 원칙에 비춰 봤습니다.

| 위치 | 쓰임 | 판정 |
|---|---|---|
| `post-write.spec.ts` `gotoForm`(`openForm`의 5개 테스트, "제목은 50자..."의 두 번째 진입) | 로그인 뒤 목록, 상세에서 작성 화면으로 주소를 열어 건너뜀 | 어긋남. 위 3에서 고침 |
| `auth.ts` `logIn` | 로그인 화면에서 시작 | 맞음(시작 화면) |
| `post-write.spec.ts` 방문자 테스트의 `/posts/new`(두 번), `/?page=99` | 주소로 여는 것이 시나리오(로그인 화면으로 보냄, 없는 페이지) | 맞음 |
| `login.spec.ts` 두 번째 `/login`, `/login?next=//example.com`, `signup.spec.ts` 두 번째 `/signup` | 주소로 여는 것이 시나리오 | 맞음 |
| `signup.spec.ts` "규칙에 맞지 않는 값" 반복의 `/signup` | 경우마다 가입 화면에서 다시 시작 | 맞음(경우마다 시작 화면) |
| `post-detail.spec.ts` "수정됨"의 `/posts/2`, "삭제된 게시글" 반복 | 각 상세를 주소로 열어 비교, 주소 직접 열기 | 맞음(이동이 없는 시나리오) |
| `post-list.spec.ts` "page가 안전한..." 반복, `/?page=10`, "표 머리글 정렬"의 다시 열기 | 주소 직접 열기, 데이터를 넣은 뒤 다시 열기 | 맞음(이동이 없는 시나리오) |
| 나머지 첫 `page.goto` | 시작 화면 | 맞음 |

harness ADR-0026 기준으로 다시 봐도 같습니다. 연결한 테스트 가운데 `page.goto`로 이동을 건너뛰는 것은 `gotoForm`을 쓰던 CB-US-5 시나리오 2, 3, 4의 테스트뿐입니다. `signup` "규칙에 맞지 않는 값"의 반복과 `post-detail` "수정됨"의 `page.goto`는 첫 화면 열기(준비)이고, `post-list` "page가 안전한...", "표 머리글 정렬"은 연결한 테스트가 아닙니다. 어긋나는 것은 `gotoForm` 하나이고, 위 3에서 고칩니다. 경계에 있는 것(데이터를 넣은 뒤 다시 열기, 반복마다 시작 화면에서 다시 시작)은 맞는 것으로 봤습니다. 판정은 "확인할 결정" 5.

### 확인할 결정

1. **ADR-0010 수락.** eslint-plugin-playwright와 eslint-plugin-better-tailwindcss를 개발 의존성으로 들입니다(`docs/decisions/0010-eslint-playwright-and-tailwind-plugins.md`).
2. **줄 높이 토큰 이름.** 토큰 원본 `Tokens.dc.html`에 없는 토큰이라 이름을 새로 정합니다. 시안 11개 화면이 `line-height:1.7`을 씁니다(상세 화면 댓글, 작성 화면 내용 입력창, 삭제 확인 창).
3. **`networkidle` 3곳을 disable 주석으로 남기는 것.** 위 "판단".
4. **괄호 형태가 잡히지 않을 때.** (제안) 패턴을 하나 더해(`\((--[^()]*)\)`처럼 괄호 안이 CSS 변수인 것) 함께 막습니다. 괄호 형태도 토큰 밖의 변수를 쓰는 임의 값이기 때문입니다. 또는 기록만 하고 두지 않습니다.

5. **기존 E2E의 이동 경로.** 위 표대로 `gotoForm`만 고치고 나머지는 맞는 것으로 둡니다. 경계에 있는 것도 클릭 경로로 바꿀지 정합니다.

### 확인 방법

- `npm run lint`: 오류와 경고 0.
- `grep -rn networkidle frontend/e2e`: 남은 곳마다 바로 윗줄에 이유가 적힌 disable 주석.
- `grep -rnE '[a-z]-\[' frontend/app`(임의 variant 제외): 임의 값 클래스 없음. `app/`에 `leading-[1.7]`, `leading-(--x)`를 일부러 넣어 `npm run lint`가 실패하는지 보고 되돌립니다.
- `npx playwright test e2e/post-write.spec.ts --repeat-each 10` 통과.
- `wc -l frontend/AGENTS.md` 200줄 이하.
- `scripts/check.sh` exit 0, draft PR에서 `check` 통과.

## CI 문서 전용 main push (2026-12-17)

- 입력: harness ADR-0029(ADR-0024의 main `push` 항목을 바꿈), `harness/integration/pr.md` "세팅 작업"과 "CI"
- 브랜치: `setup/ci-docs-main-push`. 기준 브랜치 `main`

### 바꾸는 것

`.github/workflows/check.yml`의 트리거, job 이름 `check`, `permissions`, `concurrency`, 러너, 타임아웃, `fetch-depth: 2`, 외부 action의 고정 SHA, 검증 단계의 `if`는 그대로 둡니다. 바꾸는 것은 판정 단계(`id: changes`)와 머리 주석입니다.

1. **판정 단계.** `env`에 `PUSH_BEFORE: ${{ github.event.before }}`를 두고, 셸에서 `$PUSH_BEFORE`로 읽습니다. 비교할지를 먼저 정합니다.
   - `pull_request`: 지금처럼 비교합니다.
   - `push`: `git rev-parse --verify -q HEAD^1`이 성공하고 그 해시가 `$PUSH_BEFORE`와 같을 때만 비교합니다. `HEAD^1`이 없거나 다르면 이유(두 해시 포함)를 로그에 남기고 전체를 돕니다. `before`가 `0000…`인 브랜치 생성, 강제 push, 여러 커밋 push가 여기에 듭니다.
   - 그 밖의 이벤트: 지금처럼 전체를 돕니다(트리거가 둘뿐이라 생기지 않습니다).
   - 비교할 때의 판정(`git diff --no-renames --name-only HEAD^1 HEAD`, 비어 있으면 전체, `.md`가 아닌 줄이 있으면 전체, 모두 `.md`면 건너뜀)은 지금 셸을 그대로 씁니다.
   - 판정 단계는 지금처럼 실패하지 않게 씁니다. `git rev-parse`는 `if` 조건 안에서만 부릅니다.
2. **머리 주석.** 둘째 줄을 "문서(.md)만 바꾼 PR과 그 머지로 생긴 main push는 검증 단계를 건너뛰고, 같은 PR의 이전 실행은 취소한다 (harness ADR-0024, ADR-0029)."로 바꿉니다. `fetch-depth` 주석에 push는 `HEAD^1`이 직전 main이라는 것을 더합니다.
3. **AGENTS.md.** 검증 명령의 CI 줄에서 "문서(`.md`)만 바꾼 PR은 검증 단계를 건너뜁니다"를 "문서(`.md`)만 바꾼 PR과 그 머지로 생긴 main push는 검증 단계를 건너뜁니다"로 바꾸고, 괄호의 ADR에 ADR-0029를 더합니다.

### 판단

- **`before`가 `HEAD^1`과 같다는 가정을 미리 확인했습니다.** ADR-0029 "참고"가 세팅 작업에서 확인하라고 한 것입니다. `gh api repos/khghouse/loop-harness/events`의 main `PushEvent` 4건(2026-12-14~15, PR 머지)에서 `payload.before`가 모두 `payload.head`의 첫 부모(`git rev-parse <head>^1`)와 같았습니다. 이벤트 API는 최근 것만 주므로, 머지 뒤 실제 실행의 로그로 다시 확인합니다(아래 "확인 방법").
- **판정 확인은 로컬 시뮬레이션과 머지 뒤 실제 CI로 나눕니다.** ADR-0024 때와 같은 이유입니다. 이 PR은 `check.yml`을 바꾸므로 PR 실행은 전체를 돌고, main push 판정은 머지 전에 실제 CI로 볼 수 없습니다. 머지 전에는 판정 셸을 워크플로에서 그대로 뽑아 임시 저장소에서 `GITHUB_EVENT_NAME`, `PUSH_BEFORE`를 바꿔 가며 실행합니다.
  - push: 문서만 바꾼 머지 커밋(`before`=`HEAD^1`) 건너뜀, 문서와 코드 머지 커밋 전체, 문서만이지만 `before`가 `HEAD^1`이 아님(여러 커밋 push) 전체, `before`가 `0000…`(브랜치 생성) 전체, `before`가 빈 값 전체, 깊이 1 clone(`HEAD^1` 없음) 전체
  - pull_request: ADR-0024 때의 아홉 경우를 다시 돌려 결과가 같은지 봅니다
  - 모든 경우 exit 0이어야 합니다
- **로그에 두 해시를 남깁니다.** 건너뛸 때도 `before`와 `HEAD^1`을 적어, 머지 뒤 실행에서 가정이 맞았는지 로그만으로 볼 수 있게 합니다.

### 확인 방법

- 로컬 시뮬레이션: 위 경우마다 기대한 `docs_only`와 exit 0.
- `actionlint`가 없으므로 Ruby YAML 파싱으로 구조를 봅니다(CI 추가 때와 같음).
- draft PR에서 `check`가 전체를 돌고 통과합니다(판정 로그 "문서(.md)가 아닌 파일이 있어 전체를 실행합니다.").
- 머지 뒤 확인(ADR-0029 "확인 방법", 이 세팅의 완료 정의 밖): 처음 머지하는 문서 전용 PR의 main push에서 판정 로그가 건너뜀이고 검증 단계가 skipped, 코드가 있는 PR의 main push에서 `scripts/check.sh` 실행. 머지를 정리하는 역할이 `integration/pr.md` "정리"에서 main CI를 볼 때 함께 봅니다.

## npm 새 버전의 설치 유예 (2026-12-30)

`frontend/.npmrc`에 `min-release-age=7`을 두어 배포된 지 7일이 지난 버전만 새로 설치합니다. 이유, 한계, 시험 결과는 docs ADR-0012에 있습니다. 스택 킷 v1.0.0에는 없는 파일이고, docs ADR-0011의 보안 검사와 함께 킷으로 옮길 후보입니다.
