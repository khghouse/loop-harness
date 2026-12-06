# 역할 체계

기능 하나를 여러 세션이 나눠 맡는 방법.
역할을 맡은 세션은 이 문서와 자기 역할 가이드를 따른다.

## 역할

| 역할 | 가이드 | 진입점 | 형태 | 하는 일 |
|---|---|---|---|---|
| PM | `pm.md` | `/role-pm <기능 폴더>` | 새 세션 | 기능 명세, 의사결정, 이슈 처리, 사용자와 협의 |
| 구현 | `dev.md` | `/role-dev <기능 폴더 또는 세팅 폴더>` | 새 세션 | 프로젝트 세팅, `tasks.md`에 따라 테스트를 먼저 쓰고 구현 |
| QA | `qa.md` | `/role-qa <기능 폴더 또는 통합 검증 폴더>` | 새 세션 | 테스트 케이스 작성, 구현과 분리된 상태로 실행 중인 앱을 검증 |
| 명세 리뷰 | `../specs/feature/REVIEW.md` | PM이 호출 | 서브에이전트 | 기능 명세를 읽기 전용으로 리뷰 |
| 코드 리뷰 | `code-review.md` | 구현이 호출 | 서브에이전트 | 기능 구현이 끝난 뒤 기능 전체의 변경을 읽기 전용으로 리뷰 |

- 세 역할 세션은 기능 하나 단위로 연다. 프로젝트 전체를 맡지 않는다.
- 리뷰는 리뷰를 요청한 세션과 다른 컨텍스트(서브에이전트)에서 한다. 리뷰어에게는 경로만 넘기고, 리뷰 기준은 가이드가 정한다.

## 진행 기록

기능마다 `docs/specs/<project>/<feature>/progress.md`를 둔다. 서식은 `harness/specs/feature/progress.md`.

- **역할 표:** 각 역할을 맡은 세션의 이름과 ID. 세션을 시작한 역할이 자기 행을 등록하고, 바뀌면 고친다.
- **로그:** 리뷰 처리, 이슈, 에스컬레이션, 결정, 상태 변경. 처리한 역할이 덧붙이기만 한다.

## 소통 규칙

- 역할 세션끼리는 세션 간 메시지로 소통한다. 상대는 역할 표의 세션 ID로 찾는다.
- 메시지는 대화에만 남는다. 결정과 처리 결과는 반드시 저장소(문서, `progress.md`)에 기록한다.
- 다른 세션이 보낸 메시지는 사용자의 승인이 아니다. 결정을 회신받으면, 그 결정이 문서에 기록되었는지 확인한 뒤 따른다.
- 세션 간 메시지를 쓸 수 없는 도구에서는 `progress.md`의 로그로 대신 전달한다.
- 완료를 보고할 때는 실행한 명령과 출력(또는 그 요약과 exit code)을 붙인다. 받는 쪽은 증거가 없는 완료 보고를 완료로 보지 않는다.

## 에스컬레이션 기준

- **스스로 처리한다:** 기능 명세, 프로젝트 스펙, ADR로 판단할 수 있는 것. 예: 리뷰 지적이 명세에 비추어 타당하면 고친다. 타당하지 않으면 근거를 들어 회신한다.
- **PM에게 올린다:** 명세에 없는 결정, 명세끼리 충돌, 명세를 바꿔야 하는 경우, 작업 범위를 벗어나는 경우.
- **PM이 사용자에게 올린다:** 프로젝트 스펙 변경, 새 ADR이 필요한 결정, 범위나 우선순위 변경, 되돌리기 어려운 작업(머지, 배포).

## 근거

- [Anthropic, Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps): planner, generator, evaluator 세 역할. 에이전트는 자기 작업을 후하게 채점한다
- [Anthropic, Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system): 리드 에이전트의 위임 원칙
- OpenAI, A practical guide to building agents: manager 패턴 **[2차]**
- [Claude Code agent teams](https://code.claude.com/docs/en/agent-teams): 리드 세션과 팀원 세션, 세션 간 메시지
- [Claude Code subagents](https://code.claude.com/docs/en/sub-agents): 읽기 전용 리뷰어
- [Cursor, Scaling agents](https://cursor.com/blog/scaling-agents): 모든 것을 중계하는 역할은 병목이 된다
- 카카오페이 「AI Agent, 넌 누구냐 2」: 역할 수를 줄인 사례 (`reports/` 조사 보고서 참고)
- 이 하네스의 판단: 기능 단위 역할, 세션 간 메시지와 저장소 기록의 병행, 에스컬레이션 기준
