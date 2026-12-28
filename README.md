# loop-harness

AI 코딩 에이전트가 기획서에서 출발해 동작하는 기능까지 만들게 하는 작업 틀(하네스)입니다. 어떤 에이전트(Claude Code, Codex, Gemini CLI 등)를 쓰든 같은 규칙과 같은 절차로 일하도록, 규칙과 기록을 모두 이 저장소 안에 둡니다.

샘플 프로젝트 "커뮤니티 게시판"을 실제로 만들어 가며 하네스를 다듬었습니다. 다듬은 하네스와 기술 스택의 뼈대는 [Copier](https://copier.readthedocs.io/) 템플릿으로 떼어 냈고, 이 저장소는 두 템플릿을 적용한 예입니다.

| 저장소 | 담는 것 |
|---|---|
| [loop-harness-template](https://github.com/khghouse/loop-harness-template) | 하네스. 기술 스택과 상관없이 씁니다 |
| [go-nextjs-template](https://github.com/khghouse/go-nextjs-template) | Go, Next.js, PostgreSQL 프로젝트의 뼈대와 검증 명령 |
| 이 저장소 | 두 템플릿을 적용한 샘플 프로젝트 |

## 왜 시작했나

AI 에이전트에게 개발을 맡기면 금방 한계가 드러납니다.

- **결과가 매번 다릅니다.** 같은 요청도 세션마다, 도구마다 다른 방식으로 만듭니다.
- **결정이 사라집니다.** 대화가 길어져 압축되거나 세션이 끝나면, 왜 그렇게 정했는지가 남지 않습니다.
- **스스로 쓴 것을 스스로 검사합니다.** 코드를 쓴 에이전트가 검사까지 하면 자기 실수를 잘 놓칩니다.
- **"다 됐습니다"를 믿을 근거가 없습니다.** 테스트를 돌렸는지, 화면에서 실제로 되는지 보고만으로는 알 수 없습니다.

그래서 사람이 팀을 꾸려 일하는 방식을 에이전트에게 옮겼습니다.

| 문제 | 이 하네스의 해법 |
|---|---|
| 결과가 매번 다름 | 문서마다 작성 가이드와 서식을 두고, 에이전트는 그것을 따릅니다 |
| 결정이 사라짐 | 결정은 ADR과 스펙의 결정 사항으로, 진행은 `progress.md`로 저장소에 남깁니다 |
| 스스로 검사함 | PM, 구현, QA를 서로 다른 세션이 맡고, 리뷰는 분리된 서브에이전트가 합니다 |
| 보고를 믿을 수 없음 | 완료 보고에는 실행한 명령, 출력, 커밋 해시, CI 결과를 붙입니다. 사용자가 마지막에 직접 확인합니다 |

규칙을 정할 때는 공식 문서와 표준(AGENTS.md, Agent Skills, GitHub Spec Kit, MADR 등)과 업계 사례를 먼저 찾아 근거로 삼고, 근거가 없는 부분은 "자체 판단"으로 따로 표시합니다. 근거는 결정 기록(`harness/decisions/`)에 있습니다.

## 한눈에 보는 흐름

### 1. 프로젝트 준비 (한 번)

```mermaid
flowchart LR
  A[기획서 PDF] --> B[프로젝트 스펙<br>/project-spec]
  B --> C[기술 스택과 ADR]
  C --> D[세팅<br>/role-dev]
  D --> E[디자인 시안]
  E --> F[아키텍처와 컨벤션]
```

기획서를 요구사항과 사용자 시나리오로 정리하고, 기술 스택을 정해 빈 프로젝트를 세팅합니다. 이 단계의 산출물이 이후 모든 기능의 기준이 됩니다.

### 2. 기능 사이클 (기능마다)

사용자 시나리오 몇 개를 묶어 기능 하나로 만듭니다. 기능마다 PR 하나에 명세와 구현을 담습니다.

```mermaid
flowchart TD
  S[PM: 기능 명세 작성] --> R1[명세 리뷰<br>서브에이전트]
  R1 -->|지적 반영| S
  R1 --> U1{사용자: 명세 확정}
  U1 --> Q1[QA: 테스트 케이스 작성]
  U1 --> I[구현: 테스트 먼저, 작업 하나씩]
  I --> R2[코드 리뷰<br>서브에이전트]
  R2 -->|지적 수정| I
  R2 --> Q2[QA: 실행 중인 앱을 브라우저로 검증]
  Q1 --> Q2
  Q2 -->|결함| I
  Q2 --> U2{사용자: 완료 확인}
  U2 --> M[PM: 완료 기록, PR 준비 완료]
  M --> U3[사용자: PR 머지]
```

| 단계 | 담당 | 시작 방법 | 하는 일 |
|---|---|---|---|
| 1. 명세 | PM 세션 | `/role-pm <기능 폴더>` | 기능 브랜치와 draft PR을 만들고 명세(plan, data-model, API 계약, quickstart, tasks)를 씁니다. 명세 리뷰 서브에이전트에게 리뷰를 받고, 해석이 필요한 판단은 사용자에게 묻습니다 |
| 2. QA 케이스 | QA 세션 | `/role-qa <기능 폴더>` | 확정된 명세로 `qa-cases.md`를 씁니다. 구현과 동시에 진행합니다 |
| 3. 구현 | 구현 세션 | `/role-dev <기능 폴더>` | `tasks.md`의 작업을 하나씩 처리합니다. 실패하는 테스트를 먼저 확인한 뒤 구현하고, 체크포인트마다 커밋합니다 |
| 4. 코드 리뷰 | 코드 리뷰 서브에이전트 | 구현 세션이 호출 | 기능 전체의 변경을 한 번 리뷰합니다. 리뷰 뒤 바뀐 코드는 바뀐 부분만 다시 리뷰받습니다 |
| 5. QA 검증 | QA 세션 | 구현의 완료 보고 | 완료 보고의 커밋으로 별도 작업 폴더(worktree)와 별도 포트, DB에서 앱을 띄워 검증합니다 |
| 6. 사용자 확인 | 사용자 | QA 통과 보고 | 기능 완료를 판정하고, PM이 완료 기록을 넣은 PR을 머지합니다 |

- 세션끼리는 세션 간 메시지로 소통하고, 결정과 진행은 기능 폴더의 `progress.md`에 남깁니다.
- 기능에서 하지 않기로 한 일은 `follow-ups.md`에 남겨 다음 기능을 시작할 때 다시 봅니다.
- main은 PR로만 받고, CI(`scripts/check.sh`)가 통과해야 머지를 요청합니다. 머지는 사용자가 합니다.

### 3. 통합 검증 (기능 묶음마다)

우선순위 묶음(예: P1)의 기능이 모두 끝나면, QA가 기능을 가로지르는 흐름과 기능별 회귀를 최신 main에서 다시 검증합니다. 결함은 결함마다 수정 PR로 고칩니다.

자세한 규칙은 `harness/roles/`(역할)와 `harness/integration/`(브랜치와 PR)에 있습니다.

## 지금까지

| 날짜 | 한 일 |
|---|---|
| 2026-11 | 하네스 뼈대, 프로젝트 스펙, 기술 스택과 ADR, 세팅 |
| 2026-12-08 | 첫 기능 `post-reading`(게시글 목록과 상세) 완료. 기능 사이클 첫 한 바퀴 |
| 2026-12-10 | `member-auth`(회원 가입과 로그인) 완료 |
| 2026-12-14 | `post-writing`(게시글 작성) 완료. PR 방식과 CI 도입 |
| 2026-12-15 | P1 통합 검증 통과 |
| 2026-12-16 | `comments`(댓글 작성, 열람, 삭제) 완료. P2 시작 |
| 2026-12-17 | `post-manage`(게시글 수정과 삭제) 완료 |
| 2026-12-18 | P2 통합 검증 통과 |
| 2026-12-21 | `post-search`(게시글 검색), `post-sort`(게시글 정렬) 완료 |
| 2026-12-22 | P3 통합 검증 통과. 스펙의 기능 11개 완료 |
| 2026-12-23 | 하네스와 스택 뼈대를 템플릿 저장소 두 개로 떼어 내고, 이 저장소에 적용 |

기능에서 미룬 일은 `docs/specs/community-board/follow-ups.md`에, 하네스의 진행 기록과 남은 일은 [loop-harness-template의 `progress.md`](https://github.com/khghouse/loop-harness-template/blob/main/progress.md)에 있습니다.

## 샘플 프로젝트 빌드와 실행

샘플 프로젝트 "커뮤니티 게시판"은 Go 백엔드, Next.js 프론트엔드, PostgreSQL로 되어 있습니다. 기술 스택은 `docs/tech-stack.md`, 명령의 원본은 `docs/commands.md`에 있습니다.

### 필요한 것

- Docker(데몬이 켜져 있어야 합니다)
- Go: 버전은 `backend/go.mod`
- Node.js: 버전은 `.node-version`(fnm으로 맞춥니다)
- Playwright 브라우저(E2E를 돌릴 때만)

### 처음 한 번

```bash
docker compose up -d --wait
```

```bash
cd backend && go tool -modfile=tools.mod goose -dir db/migrations postgres postgres://community_board:community_board@localhost:5432/community_board up
```

```bash
cd frontend && npm ci && npx playwright install chromium
```

`docker compose`는 PostgreSQL을 5432 포트로 띄우고 개발 DB `community_board`를 만듭니다. 두 번째 명령은 개발 DB에 테이블을 만듭니다. Go 개발 도구(sqlc, goose, oapi-codegen, golangci-lint)는 `go tool -modfile=tools.mod <도구>`로 실행하므로 따로 설치하지 않습니다.

### 서버 실행

터미널 두 개에서 각각 실행합니다.

```bash
cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board go run ./cmd/server
```

```bash
cd frontend && npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다. 백엔드는 8080 포트이고, 프론트엔드가 `/api` 요청을 백엔드로 넘깁니다.

### 빌드

```bash
cd backend && go build -o bin/server ./cmd/server
```

```bash
cd frontend && npm run build
```

### 전체 검증

```bash
scripts/check.sh
```

생성 코드 확인, 린트, 백엔드 테스트, 프론트엔드 테스트, E2E를 차례로 실행합니다. exit code 0이면 통과입니다. 테스트 DB와 E2E DB는 이 스크립트가 만듭니다. CI도 PR마다 같은 스크립트를 실행합니다.

## 저장소 구조

저장소는 세 층으로 나뉩니다.

| 층 | 위치 | 설명 | 고치는 곳 |
|---|---|---|---|
| 하네스 | `harness/`, `.agents/`, `.claude/`, 루트 `AGENTS.md`와 `CLAUDE.md` | 규칙집과 서식, 에이전트 도구가 읽는 진입 파일 | loop-harness-template에서 고치고 `copier update`로 받음 |
| 스택 | `compose.yaml`, `scripts/`, `.github/`, `backend/`와 `frontend/`의 설정, `docs/commands.md`, `docs/tech-stack.md` | 기술 스택의 뼈대와 명령 | 이 저장소. 다른 프로젝트에도 필요한 변경은 go-nextjs-template에도 넣음 |
| 프로젝트 | `docs/`의 나머지, `backend/`와 `frontend/`의 기능 코드 | 이 프로젝트의 문서와 코드 | 이 저장소 |

`harness/`는 회사의 업무 매뉴얼과 서식 모음이고, `docs/`는 그 서식으로 쓴 이 프로젝트의 문서철입니다.

```
loop-harness/
├── AGENTS.md                     # 에이전트 지시의 원본. 각 가이드와 명령 문서로 안내합니다
├── CLAUDE.md                     # Claude Code용 연결. AGENTS.md와 docs/commands.md를 불러옵니다
├── .agents/skills/               # 스킬(진입 명령): project-spec, feature-spec, role-pm, role-dev, role-qa
├── .claude/
│   ├── skills -> ../.agents/skills   # 심볼릭 링크. Claude Code가 같은 스킬을 읽습니다
│   └── agents/                   # 읽기 전용 리뷰어: feature-spec-reviewer, code-reviewer
├── .github/workflows/            # CI. check.yml은 전체 검증, dependencies.yml은 의존성 취약점 검사
│
├── harness/                      # ── 하네스: 규칙집과 서식 ──
│   ├── decisions/                # 하네스 자체의 결정 기록(ADR)과 ADR 서식
│   ├── specs/                    # 프로젝트 스펙, 기능 명세, 세팅의 가이드와 서식
│   ├── tech-stack/               # 기술 스택 문서의 가이드와 서식
│   ├── architecture/             # 아키텍처 문서의 가이드와 서식
│   ├── conventions/              # 코드 컨벤션의 가이드와 서식
│   ├── roles/                    # 역할 체계와 역할별 가이드(PM, 구현, QA, 코드 리뷰)
│   └── integration/              # 브랜치, PR, 통합 검증 절차
│
├── docs/                         # ── 프로젝트 산출물 ──
│   ├── references/               # 기획서와 디자인 시안 원본
│   ├── specs/community-board/
│   │   ├── spec.md               #   프로젝트 스펙(요구사항, 시나리오, 결정 사항)
│   │   ├── contracts/            #   API 계약(OpenAPI)
│   │   ├── follow-ups.md         #   기능 범위 밖으로 미룬 일
│   │   ├── setup/                #   프로젝트 세팅
│   │   ├── qa/                   #   통합 검증 기록
│   │   └── <feature>/            #   기능 명세와 진행 기록(post-reading, comments 등)
│   ├── decisions/                # 프로젝트의 기술 결정(ADR)
│   ├── commands.md               # 검증, 실행, QA 명령의 원본
│   ├── architecture.md           # 저장소 구조와 불변 조건
│   └── tech-stack.md             # 현재 기술 스택
│
├── backend/, frontend/           # 샘플 프로젝트 코드. 컨벤션은 각 폴더의 AGENTS.md
├── scripts/                      # check.sh는 전체 검증, check-deps.sh는 의존성 취약점 검사
├── compose.yaml                  # 로컬 PostgreSQL
└── .copier-answers.*.yml         # 적용한 템플릿의 버전과 답. 직접 고치지 않습니다
```

### 알아 둘 규칙

- **원본은 한 곳에만 둡니다.** 요구사항은 프로젝트 스펙, 필드 제약은 `data-model.md`, 기술 결정은 ADR, API 계약은 `contracts/`에만 있습니다. 다른 문서는 ID나 경로로 가리킵니다.
- **스킬은 진입점일 뿐입니다.** 규칙은 `harness/`의 가이드에 있고, 스킬은 그 가이드로 안내만 합니다.
- **결정은 덧붙이기만 합니다.** 수락한 ADR은 고치지 않고 새 ADR로 대체합니다. `progress.md`의 로그도 덧붙이기만 합니다.
- **하네스에는 프로젝트의 값을 쓰지 않습니다.** 포트, DB 이름 같은 값과 실행 명령은 `docs/commands.md`에 둡니다(harness ADR-0027, ADR-0030).

## 다른 프로젝트에 적용하기

Copier 9.19.1 이상이 필요합니다(`brew install copier`).

1. 새 프로젝트의 저장소 루트에서 하네스를 적용합니다.

   ```bash
   copier copy https://github.com/khghouse/loop-harness-template .
   ```

2. 기획서를 `docs/references/product/<YYYY-MM-DD>-<이름>.pdf`로 넣고 첫 명령을 실행합니다.

   ```text
   /project-spec docs/references/product/<기획서>.pdf
   ```

3. 기술 스택을 Go, Next.js, PostgreSQL로 정했으면 세팅할 때 스택 뼈대를 적용합니다. 다른 스택이면 `harness/specs/setup/README.md`에 따라 직접 세팅하고 `docs/commands.md`를 씁니다.

   ```bash
   copier copy https://github.com/khghouse/go-nextjs-template .
   ```

템플릿의 개선은 변경을 모두 커밋한 뒤 받습니다.

```bash
copier update --answers-file .copier-answers.harness.yml
```

```bash
copier update --answers-file .copier-answers.stack.yml
```

`.claude/skills`는 심볼릭 링크라 Windows에서는 깨질 수 있습니다.

## 결정 기록

| 위치 | 내용 |
|---|---|
| `harness/decisions/` | 하네스의 구조와 규칙. 예: AGENTS.md를 원본으로 둠, 역할 체계, 코드 리뷰 시점, PR 방식, 통합 검증 |
| `docs/decisions/` | 샘플 프로젝트의 기술 결정. 예: 저장소 구성, 데이터 저장, 인증, API 계약, 테스트와 린트 |

## 라이선스

미정입니다.
