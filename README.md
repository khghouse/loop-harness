# loop-harness

어떤 AI 코딩 에이전트(Claude Code, Codex, Gemini CLI 등)를 쓰든, 기획서에서 구현까지 같은 규칙과 같은 절차로 일하게 만드는 이식 가능한 하네스.

## 왜 만들었나

AI 에이전트에게 일을 맡기면 결과가 세션마다, 도구마다 달라진다. 이 하네스는 그 차이를 줄이기 위해 세 가지를 저장소 안에 둔다.

- **규칙:** 에이전트가 따를 작성 가이드와 템플릿
- **기록:** 결정과 진행 상황. 대화가 끝나도 저장소에 남는다
- **역할:** 계획, 구현, 검증을 서로 다른 세션이 맡는 구조

설계 근거는 업계 조사 보고서(`reports/`)와 결정 기록(`harness/decisions/`)에 있다. 구조와 규칙은 공식 문서와 표준(AGENTS.md, Agent Skills, GitHub Spec Kit, MADR 등)을 먼저 찾아 근거로 삼고, 근거가 없는 부분은 "자체 판단"으로 따로 표시한다.

## 상태

개발 중이다. 샘플 프로젝트(커뮤니티 게시판)에 적용하며 다듬고 있다.

| 영역 | 상태 |
|---|---|
| 프로젝트 스펙 (기획서 → 스펙) | 완료. 샘플 기획서로 3회 검증 |
| ADR, 기술 스택 문서 | 완료 |
| 기능 명세, 명세 리뷰, PM 역할 | 작성 완료, 검증 전 |
| 구현 역할, QA 역할, 코드 리뷰 | 미작성 |
| hook, 검증 게이트 스크립트 | 보류 |

## 일하는 흐름

```
기획서 (PDF)
   │  /project-spec
   ▼
프로젝트 스펙 ── 무엇을, 왜
   │  /role-pm → /feature-spec → 명세 리뷰 (서브에이전트)
   ▼
기능 명세 ── 어떻게 (계획, 데이터 모델, API 계약, 검증 방법, 작업)
   │  구현 세션 → 코드 리뷰 (서브에이전트)        ※ 미작성
   ▼
구현 ── 테스트를 먼저 쓰고 구현
   │  QA 세션                                     ※ 미작성
   ▼
검증 완료
```

기능 하나는 PM, 구현, QA 세 세션이 나눠 맡는다. 세션끼리는 메시지로 소통하고, 결정과 진행 상황은 기능 폴더의 `progress.md`에 남긴다.

## 패키지 구조

저장소는 세 층으로 나뉜다.

| 층 | 위치 | 한 줄 설명 | 옮겨 쓸 때 |
|---|---|---|---|
| **진입 파일** | 루트, `.agents/`, `.claude/` | 에이전트 도구가 정해진 위치에서 읽는 파일 | 함께 복사 |
| **하네스** | `harness/` | 규칙집과 양식: 작성 가이드, 템플릿, 하네스 자체의 결정 | 함께 복사 |
| **프로젝트 산출물** | `docs/` | 그 양식으로 쓴 이 프로젝트의 기록 | 복사하지 않음 |

비유하면 `harness/`는 회사의 업무 매뉴얼과 서식 모음이고, `docs/`는 그 서식으로 작성한 이 프로젝트의 문서철이다. 하네스를 다른 프로젝트로 옮길 때는 `docs/`를 빼고 나머지를 복사한다.

### 전체 트리

```
loop-harness/
├── AGENTS.md                     # 에이전트 지시의 원본. 각 가이드로 안내한다
├── CLAUDE.md                     # "@AGENTS.md" 한 줄. Claude Code용 연결
├── .node-version                 # Node.js 버전 고정 (26 LTS)
│
├── .agents/skills/               # 스킬 원본 (Codex, Gemini CLI, Copilot이 읽는 위치)
│   ├── project-spec/             #   /project-spec  기획서 → 프로젝트 스펙
│   ├── feature-spec/             #   /feature-spec  프로젝트 스펙 → 기능 명세
│   └── role-pm/                  #   /role-pm       PM 역할로 세션 시작
├── .claude/
│   ├── skills -> ../.agents/skills   # 심볼릭 링크. Claude Code가 같은 스킬을 읽는다
│   └── agents/
│       └── feature-spec-reviewer.md  # 읽기 전용 명세 리뷰어 (Claude Code 전용)
│
├── harness/                      # ── 하네스: 규칙집과 양식 ──
│   ├── decisions/                # 하네스 자체의 결정 기록 (ADR 0001~0010)
│   │   ├── README.md             #   ADR 작성 가이드 (프로젝트 ADR에도 공통)
│   │   └── template.md           #   ADR 서식 (MADR 4.0 기반)
│   ├── specs/
│   │   ├── project/              # 프로젝트 스펙의 가이드와 서식
│   │   └── feature/              # 기능 명세의 가이드와 서식
│   │       ├── README.md         #   작성 가이드
│   │       ├── REVIEW.md         #   명세 리뷰 가이드
│   │       └── plan.md, data-model.md, quickstart.md, tasks.md, progress.md  # 서식
│   ├── tech-stack/               # 기술 스택 문서의 가이드와 서식
│   └── roles/                    # 역할 체계와 역할별 가이드 (PM, 구현, QA)
│
├── docs/                         # ── 프로젝트 산출물: 샘플 프로젝트의 기록 ──
│   ├── references/product/       # 기획서 원본 (수정하지 않음)
│   ├── specs/
│   │   ├── README.md             # 스펙 인덱스
│   │   └── community-board/      # 프로젝트 하나
│   │       ├── spec.md           #   프로젝트 스펙
│   │       ├── assets/           #   화면 시안, 흐름도
│   │       ├── contracts/        #   API 계약 (OpenAPI, 아직 없음)
│   │       └── <feature>/        #   기능 명세 (아직 없음)
│   ├── decisions/                # 프로젝트의 기술 결정 (ADR 0001~0005)
│   └── tech-stack.md             # 현재 기술 스택
│
├── reports/                      # 하네스 설계를 위한 업계 조사 보고서
└── research_notes/               # 조사 보고서의 원자료
```

### 하네스와 산출물의 짝

`harness/`의 각 폴더는 `docs/`에 대응하는 산출물이 있다. 무언가를 쓰려면 왼쪽의 가이드를 읽고, 서식을 복사해, 오른쪽 위치에 쓴다.

**기획서로 프로젝트 스펙 작성** (진입점: `/project-spec`)
- 가이드와 서식: `harness/specs/project/`
- 산출물: `docs/specs/<project>/spec.md`

**프로젝트 스펙으로 기능 명세 작성** (진입점: `/feature-spec`)
- 가이드와 서식: `harness/specs/feature/`
- 산출물: `docs/specs/<project>/<feature>/`

**기능 명세 리뷰** (진입점: 리뷰어 서브에이전트)
- 가이드: `harness/specs/feature/REVIEW.md`
- 산출물: 대화로 보고하고, 처리 결과는 `progress.md`에 남긴다

**결정 기록**
- 가이드와 서식: `harness/decisions/`
- 산출물: 하네스의 결정은 `harness/decisions/`, 프로젝트의 결정은 `docs/decisions/`

**기술 스택 정리**
- 가이드와 서식: `harness/tech-stack/`
- 산출물: `docs/tech-stack.md`

**역할 맡기** (진입점: `/role-pm`)
- 가이드: `harness/roles/`
- 산출물: `docs/specs/<project>/<feature>/progress.md`

### 폴더를 볼 때 알아 둘 규칙

- **원본은 한 곳에만 둔다.** 요구사항은 프로젝트 스펙, 필드 제약은 `data-model.md`, 기술 결정은 ADR, API 계약은 프로젝트의 `contracts/`에만 있다. 다른 문서는 ID나 경로로 가리킨다.
- **스킬은 진입점일 뿐이다.** 규칙은 `harness/`의 가이드에 있고, 스킬은 그 가이드로 안내만 한다.
- **결정은 덧붙인다.** 수락한 ADR은 고치지 않고 새 ADR로 대체한다. `progress.md`의 로그도 덧붙이기만 한다.
- **이름 규칙:** 폴더와 파일 이름은 영문 kebab-case. ADR만 `NNNN-` 번호를 붙인다.

## 사용 방법

### 다른 프로젝트에 적용하기

1. `AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/`, `harness/`를 프로젝트 루트에 복사한다. `docs/`는 복사하지 않는다.
2. `AGENTS.md`에 그 프로젝트의 고유 내용을 더한다.
3. 기획서를 `docs/references/product/<YYYY-MM-DD>-<이름>.pdf`로 넣는다.

`.claude/skills`는 심볼릭 링크라 Windows에서는 깨질 수 있다.

### 기획서에서 기능 명세까지

```text
/project-spec docs/references/product/<기획서>.pdf
```
에이전트가 기획서를 읽고 프로젝트 스펙 초안을 만든다. 모호한 곳은 질문하고, 확인을 받아 확정한다.

```text
/role-pm docs/specs/<project>/<feature>
```
새 세션이 기능 PM이 된다. PM은 `/feature-spec`으로 기능 명세를 쓰고, 리뷰어 서브에이전트로 리뷰받는다.

## 결정 기록

| 위치 | 내용 |
|---|---|
| `harness/decisions/` | 하네스의 구조와 규칙에 대한 결정. 예: AGENTS.md를 원본으로 둠, 스펙 서식, 명세 단위, 역할 체계 |
| `docs/decisions/` | 샘플 프로젝트의 기술 결정. 예: 저장소 구성, 데이터 저장, 인증, API 계약, 테스트 |

## 샘플 프로젝트

`docs/`에는 하네스를 검증하기 위한 샘플 프로젝트 "커뮤니티 게시판"이 들어 있다. 기획서 PDF, 확정된 프로젝트 스펙, 기술 결정까지 진행했다. 코드(`backend/`, `frontend/`)는 아직 없다.

기술 스택: Go, PostgreSQL(sqlc, goose), Next.js, OpenAPI 3.1. 자세한 내용은 `docs/tech-stack.md`.

## 라이선스

미정.
