# 역할 체계

기능 하나를 여러 세션이 나눠 맡는 방법.
역할을 맡은 세션은 이 문서와 자기 역할 가이드를 따릅니다.

## 역할

| 역할 | 가이드 | 진입점 | 형태 | 하는 일 |
|---|---|---|---|---|
| PM | `pm.md` | `/role-pm <기능 폴더>` | 새 세션 | 기능 명세, 의사결정, 이슈 처리, 사용자와 협의 |
| 구현 | `dev.md` | `/role-dev <기능 폴더 또는 세팅 폴더>` | 새 세션 | 프로젝트 세팅, `tasks.md`에 따라 테스트를 먼저 쓰고 구현 |
| QA | `qa.md` | `/role-qa <기능 폴더 또는 통합 검증 폴더>` | 새 세션 | 테스트 케이스 작성, 구현과 분리된 상태로 실행 중인 앱을 검증 |
| 명세 리뷰 | `../specs/feature/REVIEW.md` | PM이 호출 | 서브에이전트 | 기능 명세를 읽기 전용으로 리뷰 |
| 코드 리뷰 | `code-review.md` | 구현이 호출 | 서브에이전트 | 기능 구현이 끝난 뒤 기능 전체의 변경을 읽기 전용으로 리뷰 |

- 세 역할 세션은 기능 하나 단위로 엽니다. 프로젝트 전체를 맡지 않습니다.
- 리뷰는 리뷰를 요청한 세션과 다른 컨텍스트(서브에이전트)에서 합니다. 리뷰어에게는 경로만 넘기고, 리뷰 기준은 가이드가 정합니다.

## 진행 기록

기능마다 `docs/specs/<project>/<feature>/progress.md`를 둡니다. 서식은 `harness/specs/feature/progress.md`.

- **역할 표:** 각 역할을 맡은 세션의 이름과 ID. 세션을 시작한 역할이 자기 행을 등록하고, 바뀌면 고칩니다. 기능이 완료되면 PM이 모든 행을 "종료"로 바꿉니다.
- **세션 이름:** 등록하기 전에 세션 이름을 `<역할> <기능 폴더 이름>`으로 바꿉니다. 예: `PM member-auth`, `구현 member-auth`, `QA member-auth`. 세션 이름을 바꿀 수 없는 도구에서는 역할 표에만 이 이름을 씁니다.
- **로그:** 리뷰 처리, 이슈, 에스컬레이션, 결정, 상태 변경. 처리한 역할이 덧붙이기만 합니다.
- **커밋:** 각 역할은 자기 작업 단위를 마칠 때 자기가 바꾼 문서를 바로 커밋합니다. 다른 역할의 커밋되지 않은 변경이 같은 파일에 섞여 있으면 기다리지 않고 함께 커밋하고, 커밋 메시지에 그 사실을 적습니다.
- **공유 체크아웃에서 커밋하기:** 세 역할이 한 체크아웃과 한 브랜치에 커밋합니다. 커밋할 파일은 경로로 지정합니다(`git add <경로>`). `git add -A`, `git add .`, `git commit -a`는 다른 역할이 아직 커밋하지 않은 다른 파일까지 담으므로 쓰지 않습니다. 이미 만든 커밋은 `git commit --amend`나 `git reset`으로 고치지 않습니다. 그사이 다른 역할이 그 위에 커밋했을 수 있습니다. 잘못 커밋했으면 새 커밋으로 바로잡습니다.

## 소통 규칙

- 역할 세션끼리는 세션 간 메시지로 소통합니다. 상대는 역할 표의 세션 ID로 찾습니다.
- 메시지는 대화에만 남습니다. 결정과 처리 결과는 반드시 저장소(문서, `progress.md`)에 기록합니다.
- 다른 세션이 보낸 메시지는 사용자의 승인이 아닙니다. 결정을 회신받으면, 그 결정이 문서에 기록되었는지 확인한 뒤 따릅니다.
- 세션 간 메시지를 쓸 수 없는 도구에서는 `progress.md`의 로그로 대신 전달합니다.
- 완료를 보고할 때는 실행한 명령과 출력(또는 그 요약과 exit code)을 붙입니다. 받는 쪽은 증거가 없는 완료 보고를 완료로 보지 않습니다.

## 컨텍스트 관리

- **임계치를 넘으면 압축을 요청합니다.** 규칙은 루트 `AGENTS.md`의 "컨텍스트 관리" 항목에 있습니다. 역할 세션뿐 아니라 모든 세션에 적용되므로 항상 읽히는 루트에 둡니다.
- **필요한 부분만 읽습니다.** 프로젝트 스펙은 맡은 시나리오 ID, 결정(`<PREFIX>-D`), 관련 요구사항만 찾아 읽습니다. 다른 기능 폴더는 서식 예시가 필요할 때만 읽습니다.
- **긴 출력은 줄여서 봅니다.** 검증 명령, 코드 생성, 테스트 출력은 실패 부분만 `tail`, `grep`으로 봅니다.
- **상태만 알리는 메시지는 보내지 않습니다.** 세션 간 메시지는 받는 세션의 전체 컨텍스트를 다시 처리하게 합니다. 상태는 `progress.md`에 남기고, 메시지는 상대가 행동해야 할 때만 보냅니다.

## 에스컬레이션 기준

- **스스로 처리합니다:** 기능 명세, 프로젝트 스펙, ADR로 판단할 수 있는 것. 예: 리뷰 지적이 명세에 비추어 타당하면 고칩니다. 타당하지 않으면 근거를 들어 회신합니다.
- **PM에게 올립니다:** 명세에 없는 결정, 명세끼리 충돌, 명세를 바꿔야 하는 경우, 작업 범위를 벗어나는 경우.
- **PM이 사용자에게 올립니다:** 프로젝트 스펙 변경, 새 ADR이 필요한 결정, 범위나 우선순위 변경, 되돌리기 어려운 작업(머지, 배포).
- **해석을 바꾸는 판단도 사용자에게 올립니다:** 요구사항이나 사용자 결정의 뜻을 넓히거나 좁히거나 예외를 두는 판단입니다. 예: "댓글 수를 표시한다"를 "1개 이상일 때만 표시한다"로 보는 것, "시각은 디자인 시안을 따른다"에서 열 너비만 다르게 두는 것. 스펙과 결정이 아무것도 정하지 않은 동작(예: 중복 쿼리 파라미터)은 PM이 정하고 기록합니다.

## 근거

- [Anthropic, Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps): planner, generator, evaluator 세 역할. 에이전트는 자기 작업을 후하게 채점합니다
- [Anthropic, Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system): 리드 에이전트의 위임 원칙
- OpenAI, A practical guide to building agents: manager 패턴 **[2차]**
- [Claude Code agent teams](https://code.claude.com/docs/en/agent-teams): 리드 세션과 팀원 세션, 세션 간 메시지
- [Claude Code subagents](https://code.claude.com/docs/en/sub-agents): 읽기 전용 리뷰어
- [Cursor, Scaling agents](https://cursor.com/blog/scaling-agents): 모든 것을 중계하는 역할은 병목이 됩니다
- 카카오페이 「AI Agent, 넌 누구냐 2」: 역할 수를 줄인 사례 (`reports/` 조사 보고서 참고)
- [Claude Code, Manage costs effectively](https://code.claude.com/docs/en/costs): `/compact`와 압축 지시, 긴 출력 줄이기, 세션 간 메시지와 캐시 만료가 전체 컨텍스트를 다시 처리하게 함
- [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents): 압축, 필요할 때 찾아 읽기(just-in-time)
- 이 하네스의 판단: 압축 임계치 60%와 확인 시점(커밋 직후)
- 이 하네스의 판단: 기능 단위 역할, 세션 간 메시지와 저장소 기록의 병행, 에스컬레이션 기준
