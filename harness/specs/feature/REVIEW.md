# 기능 명세 리뷰 가이드

기능 명세가 프로젝트 스펙, 프로젝트 결정, 하네스 규칙과 맞는지 읽기 전용으로 리뷰하는 방법.
절차와 보고 형식은 GitHub Spec Kit의 analyze 명령을 따르고, 이 하네스의 구조에 맞게 바꿨다.

## 원칙

- **읽기 전용이다.** 어떤 파일도 고치지 않는다. 고칠 방법은 제안만 하고, 반영은 PM이 한다.
- 기능 명세를 쓴 세션과 다른 컨텍스트(서브에이전트)에서 한다.
- 정확성과 누락만 본다. 문체와 표현은 다루지 않는다.
- 없는 내용을 지어내지 않는다. 문서에 없으면 "없음"으로 보고한다.
- 저장소 문서가 아니라 외부 지식(도구의 기본 동작, 생성 결과 등)에 근거한 발견 사항은 요약 끝에 `[검증 필요]`를 붙인다.
- 같은 입력이면 같은 ID와 같은 개수가 나오도록, 정해진 순서로 본다.

## 입력

- **대상:** 기능 폴더 경로 하나. 그 안의 `plan.md`, `data-model.md`, `quickstart.md`, `tasks.md`
- **계약:** `plan.md`의 "API 계약" 표에 적힌 경로를 `../contracts/`의 계약 파일에서 찾아 읽는다.
- **기준:**
  - 프로젝트 스펙 `../spec.md`
  - `docs/tech-stack.md`, `docs/decisions/`, `harness/decisions/`
  - `AGENTS.md`
  - 기능 명세 가이드 `harness/specs/feature/README.md`

## 탐지 관점

| 코드 | 관점 | 예 |
|---|---|---|
| A | 중복 | 같은 제약이 `data-model.md`와 `tasks.md`에 다르게 적혀 있다 |
| B | 모호 | "빠르게"처럼 측정 기준이 없다. TODO나 빈 자리표시가 남아 있다 |
| C | 불충분 | 수용 시나리오에 대응하는 검증이 없다. `plan.md`에 없는 파일을 작업이 가리킨다 |
| D | 규칙 위반 | AGENTS.md, 수락된 ADR, `docs/tech-stack.md`와 충돌한다 |
| E | 누락 | 요구사항에 작업이 없다. 시나리오에 테스트 작업이나 quickstart가 없다. 필드 제약을 구현하는 작업에 `data-model.md`의 `<엔티티>.<필드>` 인용이 없다 |
| F | 불일치 | 프로젝트 스펙과 `data-model.md`의 제약이 다르다. 계약과 `data-model.md`가 다르다. 같은 대상을 다른 용어로 부른다 |
| G | 범위 이탈 | 프로젝트 스펙에 없는 요구사항을 새로 만들었다 |

## 심각도

- **CRITICAL:** 규칙 위반(D), 범위 이탈(G), 핵심 기능의 요구사항에 작업이 하나도 없음
- **HIGH:** 서로 충돌하는 내용, 검증할 수 없는 수용 기준, 필드 제약 인용의 누락이나 모순
- **MEDIUM:** 용어 불일치, 비기능 요구사항의 작업 누락, 덜 다뤄진 엣지 케이스
- **LOW:** 실행 순서에 영향이 없는 작은 중복

## 보고서

파일로 쓰지 않고, 호출한 세션에 아래 형식으로 돌려준다.

```markdown
## 기능 명세 리뷰: <기능 폴더>

### 발견 사항
| ID | 관점 | 심각도 | 위치 | 요약 | 권고 |
|---|---|---|---|---|---|
| A1 | 중복 | LOW | tasks.md T012 | … | … |

### 커버리지
| 시나리오·요구사항 | 작업 ID | quickstart | 비고 |
|---|---|---|---|

### 필드 제약 커버리지
| 필드 (Entity.field) | 근거 요구사항 | 구현 작업 ID | 비고 |
|---|---|---|---|

### 지표
- 요구사항 수, 작업 수, 커버리지(작업이 하나 이상 있는 요구사항의 비율), CRITICAL 수

### 다음 행동
```

- ID는 관점 코드와 번호로 붙인다. 예: `A1`, `E3`
- 발견 사항은 최대 50건이다. 넘으면 나머지는 개수만 요약한다.
- 발견 사항이 없으면 "없음"과 함께 커버리지와 지표를 보고한다.
- 다음 행동: CRITICAL이 있으면 구현 전에 해결해야 한다고 적는다. 수정안은 요청받았을 때만 제시한다.

## 리뷰 이후 (PM)

- PM은 발견 사항마다 수용, 반려, 에스컬레이션을 판단한다. 기준은 `harness/roles/README.md`의 에스컬레이션 기준이다.
- 처리 결과는 `progress.md` 로그에 `[리뷰 처리]`로 남기고, 출처에 회차를 적는다. 예: `명세 리뷰 2회차`
- `[검증 필요]`가 붙은 발견 사항으로 ADR이나 프로젝트 스펙을 바꾸기 전에, 문서나 실제 실행으로 전제를 확인한다. 확인할 수 없으면 결정에 "전제 미확인"과 확인할 시점(예: 작업 ID)을 함께 기록하고, 사용자에게 그 사실을 알린다.

### 재리뷰와 종료 조건

| 리뷰 결과 | 처리 |
|---|---|
| CRITICAL, HIGH가 0건 | 리뷰를 끝낸다. MEDIUM, LOW는 수용하거나 반려하고 근거를 로그에 남긴다 |
| CRITICAL, HIGH가 남음 | 수정한 뒤 **새 서브에이전트**에게 처음부터 다시 리뷰받는다. 이전 리뷰 결과는 넘기지 않는다 |
| 3회차까지 리뷰해도 CRITICAL, HIGH가 남음 | 멈추고 사용자에게 올린다. 사용자가 승인하면 회차를 늘린다 |

- 지적 0건을 종료 조건으로 삼지 않는다. 리뷰어는 찾으라고 하면 늘 무언가를 찾는다.
- 에스컬레이션한 발견 사항은 사용자의 결정을 기록한 뒤 다음 회차를 진행한다.

## 도구별 실행 방법

| 도구 | 방법 | 읽기 전용 강제 |
|---|---|---|
| Claude Code | 서브에이전트 `.claude/agents/feature-spec-reviewer.md` | `tools: Read, Grep, Glob`로 강제. Bash를 주지 않는다 |
| Codex | `.codex/agents/<name>.toml` (미작성) | 에이전트별 설정이 없다. 세션의 읽기 전용 권한(`:read-only`)을 따르고, 에이전트 파일에는 지시로만 둔다 |
| Gemini CLI | `.gemini/agents/<name>.md` (미작성) | `tools` 허용 목록으로 강제 |

## 근거

- [Spec Kit analyze 명령](https://raw.githubusercontent.com/github/spec-kit/main/templates/commands/analyze.md): 읽기 전용, 탐지 관점, 심각도, 보고서와 커버리지 표, 최대 50건
- [Claude Code best practices](https://code.claude.com/docs/en/best-practices): 새 컨텍스트의 리뷰어, 스타일 제외
- [Claude Code subagents](https://code.claude.com/docs/en/sub-agents): `tools`로 읽기 전용 제한, Bash 주의
- [Codex subagents](https://learn.chatgpt.com/codex/agent-configuration/subagents), [Gemini CLI subagents](https://geminicli.com/docs/core/subagents/): 도구별 정의 형식
- [Stripe Minions](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2): 재시도 횟수 상한 뒤 사람에게 넘김
- 이 하네스의 판단: 규칙 점검 대상을 AGENTS.md와 ADR로 바꿈(원문은 constitution), 범위 이탈(G) 관점, 보고서를 파일로 쓰지 않고 처리 결과만 로그에 남김, 재리뷰 최대 3회차
