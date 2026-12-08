# loop-harness

어떤 AI 코딩 에이전트(Claude Code, Codex, Gemini CLI 등)를 쓰든, 기획서에서 구현까지 같은 규칙과 같은 절차로 일하게 만드는 이식 가능한 하네스입니다.

## 만든 이유

AI 에이전트에게 일을 맡기면 결과가 세션마다, 도구마다 달라집니다. 이 하네스는 그 차이를 줄이기 위해 세 가지를 저장소 안에 둡니다.

- **규칙:** 에이전트가 따를 작성 가이드와 템플릿
- **기록:** 결정과 진행 상황. 대화가 끝나도 저장소에 남습니다
- **역할:** 계획, 구현, 검증을 서로 다른 세션이 맡는 구조

설계 근거는 업계 조사 보고서(`reports/`)와 결정 기록(`harness/decisions/`)에 있습니다. 구조와 규칙은 공식 문서와 표준(AGENTS.md, Agent Skills, GitHub Spec Kit, MADR 등)을 먼저 찾아 근거로 삼고, 근거가 없는 부분은 "자체 판단"으로 따로 표시합니다.

## 상태

개발 중입니다. 샘플 프로젝트(커뮤니티 게시판)에 적용하며 다듬고 있습니다.

| 영역 | 상태 |
|---|---|
| 프로젝트 스펙 (기획서 → 스펙) | 완료. 샘플 기획서로 3회 검증 |
| ADR, 기술 스택, 아키텍처, 컨벤션 문서 | 완료 |
| 역할(PM, 구현, QA), 명세 리뷰, 코드 리뷰 | 완료. 첫 기능에 적용해 한 사이클 검증 |
| 통합 검증 | 작성 완료, 검증 전 |
| hook, 검증 게이트 스크립트 | 보류 |

## 작업 흐름

### 프로젝트 준비 (한 번)

프로젝트 스펙(`/project-spec`) → 기술 스택과 ADR → 세팅(`/role-dev <세팅 폴더>`) → 디자인 시안 → 아키텍처와 컨벤션 문서

### 기능 사이클

| 단계 | 담당 | 시작 방법 | 하는 일 |
|---|---|---|---|
| 1. 명세 | PM 세션 | `/role-pm <기능 폴더>` | `/feature-spec`으로 명세를 쓰고, 명세 리뷰 서브에이전트(`feature-spec-reviewer`)에게 리뷰를 받습니다 |
| 2. QA 케이스 | QA 세션 | `/role-qa <기능 폴더>` | 확정된 명세로 `qa-cases.md`를 씁니다. 구현과 병행할 수 있습니다 |
| 3. 구현 | 구현 세션 | `/role-dev <기능 폴더>` | `tasks.md`의 작업을 하나씩 처리합니다. 테스트를 먼저 쓰고 구현하며, 체크포인트마다 커밋합니다 |
| 4. 코드 리뷰 | 코드 리뷰 서브에이전트(`code-reviewer`) | 구현 세션이 호출 | 기능 구현을 모두 마친 뒤 기능 전체의 변경을 한 번 리뷰합니다. 지적 사항은 구현 세션이 새 커밋으로 고칩니다 |
| 5. QA 검증 | QA 세션 | 구현 세션의 완료 보고 | 실행 중인 앱을 브라우저로 검증합니다. 결함이 나오면 구현 세션이 재현 테스트를 쓰고 고친 뒤, QA가 다시 검증합니다 |
| 6. 사용자 확인 | 사용자 | QA 통과 보고 | 실행 중인 앱을 직접 확인하고 기능 완료를 판정합니다 |

- 사용자가 기능마다 역할 세션(PM, 구현, QA)을 새로 엽니다. 리뷰는 서브에이전트가 맡습니다. 요청한 세션과 분리된 컨텍스트에서 읽기 전용으로 리뷰합니다.
- 세션끼리는 세션 간 메시지로 소통하고, 결정과 진행 상황은 기능 폴더의 `progress.md`에 남깁니다.
- 완료 보고에는 실행한 명령과 출력을 붙입니다. 증거가 없는 보고는 완료로 보지 않습니다.
- 명세로 판단할 수 없는 일은 PM에게 올립니다. 스펙을 바꾸거나 요구사항의 해석을 바꾸는 판단은 PM이 사용자에게 올립니다.

자세한 규칙은 `harness/roles/`에 있습니다.

## 패키지 구조

저장소는 세 층으로 나뉩니다.

| 층 | 위치 | 한 줄 설명 | 옮겨 쓸 때 |
|---|---|---|---|
| **진입 파일** | 루트, `.agents/`, `.claude/` | 에이전트 도구가 정해진 위치에서 읽는 파일 | 함께 복사 |
| **하네스** | `harness/` | 규칙집과 양식: 작성 가이드, 템플릿, 하네스 자체의 결정 | 함께 복사 |
| **프로젝트 산출물** | `docs/` | 그 양식으로 쓴 이 프로젝트의 기록 | 복사하지 않음 |

비유하면 `harness/`는 회사의 업무 매뉴얼과 서식 모음이고, `docs/`는 그 서식으로 작성한 이 프로젝트의 문서철입니다. 하네스를 다른 프로젝트로 옮길 때는 `docs/`를 빼고 나머지를 복사합니다.

### 전체 트리

```
loop-harness/
├── AGENTS.md                     # 에이전트 지시의 원본. 각 가이드로 안내합니다
├── CLAUDE.md                     # "@AGENTS.md" 한 줄. Claude Code용 연결
├── .node-version                 # Node.js 버전 고정 (26 LTS)
│
├── .agents/skills/               # 스킬 원본 (Codex, Gemini CLI, Copilot이 읽는 위치)
│   ├── project-spec/             #   /project-spec  기획서 → 프로젝트 스펙
│   ├── feature-spec/             #   /feature-spec  프로젝트 스펙 → 기능 명세
│   ├── role-pm/                  #   /role-pm       PM 역할로 세션 시작
│   ├── role-dev/                 #   /role-dev      구현 역할로 세션 시작
│   └── role-qa/                  #   /role-qa       QA 역할로 세션 시작
├── .claude/
│   ├── settings.json             # 출력 언어(한국어) 설정
│   ├── skills -> ../.agents/skills   # 심볼릭 링크. Claude Code가 같은 스킬을 읽습니다
│   └── agents/                   # 읽기 전용 리뷰어 (Claude Code 전용)
│       ├── feature-spec-reviewer.md  #   명세 리뷰
│       └── code-reviewer.md          #   코드 리뷰
│
├── harness/                      # ── 하네스: 규칙집과 양식 ──
│   ├── progress.md               # 하네스 설계 작업의 진행 기록
│   ├── decisions/                # 하네스 자체의 결정 기록 (ADR 0001~0016)
│   │   ├── README.md             #   ADR 작성 가이드 (프로젝트 ADR에도 공통)
│   │   └── template.md           #   ADR 서식 (MADR 4.0 기반)
│   ├── specs/
│   │   ├── project/              # 프로젝트 스펙의 가이드와 서식
│   │   └── feature/              # 기능 명세의 가이드와 서식
│   │       ├── README.md         #   작성 가이드
│   │       ├── REVIEW.md         #   명세 리뷰 가이드
│   │       └── plan.md, data-model.md, quickstart.md, tasks.md, progress.md, qa-cases.md  # 서식
│   ├── tech-stack/               # 기술 스택 문서의 가이드와 서식
│   ├── architecture/             # 아키텍처 문서의 가이드와 서식
│   ├── conventions/              # 패키지별 코드 컨벤션의 가이드와 서식
│   └── roles/                    # 역할 체계와 역할별 가이드 (PM, 구현, QA, 코드 리뷰)
│
├── docs/                         # ── 프로젝트 산출물: 샘플 프로젝트의 기록 ──
│   ├── references/
│   │   ├── product/              # 기획서 원본 (수정하지 않음)
│   │   └── design/               # 디자인 시안 원본
│   ├── specs/
│   │   ├── README.md             # 스펙 인덱스
│   │   └── community-board/      # 프로젝트 하나
│   │       ├── spec.md           #   프로젝트 스펙
│   │       ├── assets/           #   화면 시안, 흐름도
│   │       ├── contracts/        #   API 계약 (OpenAPI)
│   │       ├── setup/            #   프로젝트 세팅
│   │       └── <feature>/        #   기능 명세 (예: post-reading)
│   ├── decisions/                # 프로젝트의 기술 결정 (ADR 0001~0007)
│   ├── architecture.md           # 저장소 구조와 불변 조건
│   └── tech-stack.md             # 현재 기술 스택
│
├── backend/, frontend/           # 샘플 프로젝트 코드. 컨벤션은 각 폴더의 AGENTS.md
├── scripts/check.sh              # 전체 검증 명령
├── compose.yaml                  # 로컬 PostgreSQL
│
├── reports/                      # 하네스 설계를 위한 업계 조사 보고서
└── research_notes/               # 조사 보고서의 원자료
```

### 하네스와 산출물의 짝

`harness/`의 각 폴더에는 `docs/`에 대응하는 산출물이 있습니다. 문서를 쓸 때는 가이드를 읽고, 서식을 복사해 산출물 위치에 씁니다.

**기획서로 프로젝트 스펙 작성** (진입점: `/project-spec`)
- 가이드와 서식: `harness/specs/project/`
- 산출물: `docs/specs/<project>/spec.md`

**프로젝트 스펙으로 기능 명세 작성** (진입점: `/feature-spec`)
- 가이드와 서식: `harness/specs/feature/`
- 산출물: `docs/specs/<project>/<feature>/`

**기능 명세 리뷰** (진입점: 명세 리뷰 서브에이전트)
- 가이드: `harness/specs/feature/REVIEW.md`
- 산출물: 리뷰 보고는 대화로 받고, 처리 결과는 `progress.md`에 남깁니다

**결정 기록**
- 가이드와 서식: `harness/decisions/`
- 산출물: 하네스의 결정은 `harness/decisions/`, 프로젝트의 결정은 `docs/decisions/`

**기술 스택 정리**
- 가이드와 서식: `harness/tech-stack/`
- 산출물: `docs/tech-stack.md`

**아키텍처 정리**
- 가이드와 서식: `harness/architecture/`
- 산출물: `docs/architecture.md`

**코드 컨벤션 정리**
- 가이드와 서식: `harness/conventions/`
- 산출물: 패키지 폴더의 `AGENTS.md` (예: `backend/AGENTS.md`)

**역할 맡기** (진입점: `/role-pm`, `/role-dev`, `/role-qa`)
- 가이드: `harness/roles/`
- 산출물: 기능 폴더의 `progress.md`. QA는 `qa-cases.md`도 씁니다

### 폴더를 볼 때 알아 둘 규칙

- **원본은 한 곳에만 둡니다.** 요구사항은 프로젝트 스펙, 필드 제약은 `data-model.md`, 기술 결정은 ADR, API 계약은 프로젝트의 `contracts/`에만 있습니다. 다른 문서는 ID나 경로로 가리킵니다.
- **스킬은 진입점일 뿐입니다.** 규칙은 `harness/`의 가이드에 있고, 스킬은 그 가이드로 안내만 합니다.
- **결정은 덧붙이기만 합니다.** 수락한 ADR은 고치지 않고 새 ADR로 대체합니다. `progress.md`의 로그도 덧붙이기만 합니다.
- **이름 규칙:** 폴더와 파일 이름은 영문 kebab-case를 씁니다. ADR만 `NNNN-` 번호를 붙입니다.

## 사용 방법

### 다른 프로젝트에 적용하기

1. `AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/`, `harness/`를 프로젝트 루트에 복사합니다. `docs/`는 복사하지 않습니다.
2. `AGENTS.md`에 그 프로젝트의 고유 내용을 더합니다.
3. 기획서를 `docs/references/product/<YYYY-MM-DD>-<이름>.pdf`로 넣습니다.
4. 이후에는 "작업 흐름" 순서대로 진행합니다. 첫 명령은 다음과 같습니다.

```text
/project-spec docs/references/product/<기획서>.pdf
```

`.claude/skills`는 심볼릭 링크라 Windows에서는 깨질 수 있습니다.

## 결정 기록

| 위치 | 내용 |
|---|---|
| `harness/decisions/` | 하네스의 구조와 규칙에 대한 결정. 예: AGENTS.md를 원본으로 둠, 스펙 서식, 명세 단위, 역할 체계, 코드 리뷰 시점 |
| `docs/decisions/` | 샘플 프로젝트의 기술 결정. 예: 저장소 구성, 데이터 저장, 인증, API 계약, 테스트 |

## 샘플 프로젝트

`docs/`와 `backend/`, `frontend/`에는 하네스를 검증하기 위한 샘플 프로젝트 "커뮤니티 게시판"이 들어 있습니다. 프로젝트 스펙, 기술 결정, 세팅을 마쳤고, 첫 기능(게시글 목록과 상세 열람)을 구현했습니다.

기술 스택은 Go, PostgreSQL(sqlc, goose), Next.js, OpenAPI 3.1입니다. 자세한 내용은 `docs/tech-stack.md`에 있습니다. 검증과 실행 명령은 `AGENTS.md`의 "검증 명령" 절에 있습니다.

## 라이선스

미정입니다.
