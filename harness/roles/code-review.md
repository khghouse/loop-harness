# 코드 리뷰 가이드

구현 역할이 기능의 모든 작업을 마친 뒤, 기능 전체의 변경을 읽기 전용으로 리뷰하는 방법. 세팅 작업은 보안에 닿는 것만 리뷰합니다("세팅 작업의 리뷰").
심각도와 재리뷰 규칙은 기능 명세 리뷰(`harness/specs/feature/REVIEW.md`)와 같고, 탐지 관점은 코드에 맞게 바꿨습니다.

## 원칙

- **읽기 전용입니다.** 파일을 고치지 않고, 커밋, 체크아웃, 테스트 실행을 하지 않습니다. 명령은 `git diff`, `git log`, `git show`만 씁니다.
- 구현한 세션과 다른 컨텍스트(서브에이전트)에서 합니다.
- 테스트, 린트, 빌드는 구현 역할이 증거와 함께 끝낸 것으로 봅니다. 리뷰어는 기계 검사가 잡지 못하는 것을 봅니다.
- 확실한 것만 보고합니다. 코드 위치와, 어긋나는 시나리오, 계약, 규칙을 인용할 수 없으면 보고하지 않습니다.
- 이번 기능의 커밋 범위에서 생긴 문제만 봅니다.
- 저장소 문서가 아니라 외부 지식(라이브러리 동작 등)에 근거한 발견 사항은 요약 끝에 `[검증 필요]`를 붙입니다.

## 입력

- 기능 폴더 경로, 커밋 범위 `<base>..HEAD`. base는 구현 역할이 통합 방식의 "리뷰 범위"(`harness/integration/README.md`)로 정해 넘깁니다. 기본 방식은 기능 base, PR 방식은 명세 확정 커밋입니다. 리뷰 뒤 바뀐 코드를 리뷰할 때는 마지막으로 리뷰받은 HEAD가 base입니다(`dev.md` "리뷰 뒤 코드 변경").
- 범위의 diff와, 바뀐 파일의 전체 내용(주변 맥락)
- 기능 폴더의 `tasks.md`, `plan.md`, `data-model.md`
- 프로젝트 계약 `../contracts/`, 프로젝트 스펙 `../spec.md`
- `AGENTS.md`와 바뀐 파일에 가장 가까운 패키지 `AGENTS.md`(코드 컨벤션), `docs/decisions/`, `docs/tech-stack.md`

## 탐지 관점

| 코드 | 관점 | 예 |
|---|---|---|
| S | 명세 불일치 | 수용 시나리오, 계약의 상태 코드나 스키마, `data-model.md`의 제약과 다르게 동작합니다 |
| B | 버그 | 입력과 무관하게 틀린 결과, 경계값(0건, 마지막 페이지), 무시한 에러 |
| X | 보안 | 인가 누락, 검증하지 않은 입력, 세션 쿠키 속성이나 `Origin` 확인 누락, 비밀값 노출 |
| D | 규칙 위반 | 수락된 결정이나 AGENTS.md와 정면으로 충돌합니다. 해당 규칙을 인용합니다 |
| T | 테스트 | 코드가 깨져도 통과하는 테스트, 수용 시나리오를 실제로 검증하지 않는 테스트(시나리오의 화면 이동을 주소 직접 열기로 건너뛴 테스트 포함, ADR-0026), "역할별 권한"의 금지 칸에서 거부를 확인하는 테스트가 없음(ADR-0031), 지우거나 건너뛰거나 약하게 바꾼 단언 |
| C | 복잡도와 범위 | 명세에 없는 기능, 지금 쓰지 않는 추상화, 빈 구현이나 임시 구현 |
| Q | 결정 필요 | 명세로 판단할 수 없습니다. 심각도를 매기지 않습니다 |

## 보고하지 않는 것

- 린터, 포매터, 컴파일러가 잡는 것
- 이번 범위 밖의 기존 문제
- 스타일 가이드에 없는 개인 취향
- 버그처럼 보이지만 확인하지 못한 것
- 특정 입력이나 상태에서만 날 수 있다는 추측
- 명세나 규칙이 요구하지 않는 일반 의견(테스트를 더 쓰라, 보안을 강화하라)

## 심각도

- **CRITICAL:** 보안 취약점, 데이터 손실, 수락된 결정과 정면 충돌, 테스트를 약하게 바꿔 통과시킴, 빈 구현을 완료로 표시함
- **HIGH:** 수용 시나리오나 계약과 다르게 동작함, 입력과 무관하게 틀린 결과, 수용 시나리오를 검증하지 못하는 테스트, 권한 금지 칸의 테스트 누락
- **MEDIUM:** 특정 조건에서 나는 버그, 처리하지 않은 에러, 불필요한 복잡도
- **LOW:** 이름, 주석처럼 동작에 영향이 없는 것
- MEDIUM과 LOW는 합쳐 최대 10건입니다.

## 보고서

파일로 쓰지 않고, 호출한 세션에 아래 형식으로 돌려줍니다.

```markdown
## 코드 리뷰: <기능 폴더> (<base>..<head>)

### 발견 사항
| ID | 관점 | 심각도 | 위치 (파일:줄) | 요약 | 근거 | 권고 |
|---|---|---|---|---|---|---|
| S1 | 명세 불일치 | HIGH | backend/... | … | <PREFIX>-FR-012 | … |

### 결정 필요 (Q)
- <질문>: 관련 위치

### 수용 시나리오와 테스트
| 수용 시나리오 | 테스트 | 판단 (검증함, 약함, 없음) |
|---|---|---|

### 지표
- 바뀐 파일 수, CRITICAL 수, HIGH 수

### 다음 행동
```

- ID는 관점 코드와 번호로 붙입니다. 예: `S1`, `T2`
- 근거에는 요구사항 ID, 계약 경로, ADR 번호, AGENTS.md 문장 중 하나를 적습니다.
- 발견 사항이 없으면 "없음. 명세 일치, 버그, 보안, 규칙, 테스트를 확인했습니다."라고 쓰고 수용 시나리오 표를 보고합니다.

## 세팅 작업의 리뷰

세팅의 완료는 실행 결과로 판정합니다(ADR-0011). 다만 보안 결함은 실행해도 드러나지 않으므로, 보안에 닿는 세팅 작업은 코드 리뷰를 한 번 받습니다(ADR-0032).

- **대상:** 인증, 권한, 외부 입력 처리, 비밀값, 의존성, CI 워크플로 중 하나라도 바꾼 세팅 작업입니다. 애매하면 받습니다. 나머지 세팅 작업은 받지 않습니다.
- **제외:** 스택 킷에서 그대로 받은 파일과 세팅 계획 문서는 리뷰하지 않습니다. 킷과 다르게 한 것은 세팅 폴더의 `plan.md`에 있습니다.
- **입력:** 기능 폴더 대신 세팅 폴더(`docs/specs/<project>/setup/`)와 통합 방식의 "세팅 작업"이 정한 커밋 범위입니다.
- **관점과 심각도:** 위와 같습니다. 보고서의 "수용 시나리오와 테스트"에는 "해당 없음"이라고 씁니다.

## 리뷰 이후 (구현)

- 발견 사항마다 수용, 반려, 에스컬레이션을 판단합니다. 기준은 `harness/roles/README.md`의 에스컬레이션 기준입니다.
- 수정은 새 커밋으로 합니다.
- 처리 결과는 `progress.md` 로그에 `[리뷰 처리]`로 남깁니다. 출처 예: `코드 리뷰 2회차`
- 재리뷰와 종료 조건은 `REVIEW.md`의 "재리뷰와 종료 조건"을 따릅니다. 재리뷰는 새 서브에이전트에게 같은 base부터 새 HEAD까지의 범위로 요청합니다.

## 도구별 실행 방법

| 도구 | 방법 | 읽기 전용 강제 |
|---|---|---|
| Claude Code | 서브에이전트 `.claude/agents/code-reviewer.md` | Edit와 Write를 주지 않습니다. Bash는 git 읽기 명령에만 쓰도록 지시합니다 |
| Codex | 내장 `/review` (커밋이나 base 브랜치 기준) | 리뷰는 작업 트리를 바꾸지 않습니다 |
| Gemini CLI | `.gemini/agents/<name>.md` (미작성) | `tools` 허용 목록으로 강제 |

## 근거

- [Google eng-practices, What to look for in a code review](https://google.github.io/eng-practices/review/reviewer/looking-for.html), [The Standard of Code Review](https://google.github.io/eng-practices/review/reviewer/standard.html): 보는 관점, 테스트가 깨진 코드에서 실제로 실패하는가, 개인 취향으로 막지 않음
- [Claude 공식 code-review 플러그인](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/plugins/code-review/commands/code-review.md): 확신이 높은 것만 보고, 보고하지 않는 목록, 규칙 인용, 변경된 코드로 범위 제한
- [Claude Code subagents](https://code.claude.com/docs/en/sub-agents), [Claude Code best practices](https://code.claude.com/docs/en/best-practices): git diff 기반 리뷰어, Edit와 Write 제외, Bash가 있으면 파일을 바꿀 수 있다는 주의, 코드를 쓰지 않은 새 컨텍스트
- [Codex code review in GitHub](https://learn.chatgpt.com/docs/third-party/github), [Custom code review rules for Codex](https://developers.openai.com/blog/custom-code-review-rules-for-codex): 높은 우선순위만 보고, 기계적 검사는 CI에 맡김, 넓은 지시는 리뷰를 시끄럽게 만듦
- [Böckeler, Harness engineering](https://martinfowler.com/articles/harness-engineering.html): 기계 검사와 추론 검사의 분리 **[개인]**
- [Anthropic, Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps): 단계마다 하던 평가를 마지막 1회로 줄인 V2
- 이 하네스의 판단: 기능 구현이 끝난 뒤 한 번 리뷰(ADR-0016), 관점 코드 S, B, X, D, T, C, MEDIUM과 LOW 상한, 명세 리뷰와 같은 재리뷰 규칙, 보안에 닿는 세팅만 리뷰(ADR-0032)
