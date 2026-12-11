# 통합 방식

구현 커밋을 어디에 쌓고 어떻게 반영하는지 정하는 방법.
프로젝트는 PR 방식을 쓸지만 고릅니다. 고르지 않으면 이 문서의 "기본 방식"을 따릅니다.

## 고르는 법

- PR 방식을 쓰는 프로젝트는 `AGENTS.md`에 다음 한 줄을 둡니다. `- PR 방식을 씁니다. 구현 커밋을 반영할 때는 harness/integration/pr.md를 따릅니다.`
- 이 줄이 없으면 기본 방식입니다.
- 에이전트는 환경(원격 저장소, `gh` 인증, 브랜치 이름)을 보고 방식을 추론하지 않습니다. `AGENTS.md`의 선언만 봅니다.
- 구현 역할은 기능을 시작할 때 방식을 `progress.md` 로그에 적습니다. 기능 도중에는 방식을 바꾸지 않습니다. 바꾸면 다음 기능부터 적용합니다.

## 방식이 정하는 것

두 방식은 아래 다섯 항목을 정합니다. 역할 가이드는 이 항목 이름으로 가리킵니다(예: 통합 방식의 "리뷰 범위").

| 항목 | 기본 방식 | PR 방식 (`pr.md`) |
|---|---|---|
| 시작 | 작업 브랜치와 기능 base를 기록 | 기능 브랜치를 만들고 draft PR을 엶 |
| 리뷰 범위 | `<기능 base>..HEAD` | `git merge-base <기준 브랜치> HEAD`부터 HEAD |
| 검증 대상 | 보고한 커밋 | push한 커밋 |
| 반영 | 사용자가 정한 대로 사용자가 함 | 사용자가 PR을 머지 |
| 정리 | 없음 | 기준 브랜치로 돌아가 기능 브랜치 삭제 |

역할 구성, 리뷰 시점(ADR-0016), 리뷰 뒤 바뀐 코드의 리뷰와 QA 재검증(ADR-0017), 완료 판정은 두 방식이 같습니다. 방식 문서에 두지 않습니다.

## 기본 방식

PR 방식을 선언하지 않은 프로젝트의 방식입니다. 에이전트는 브랜치를 정하지 않습니다.

- **시작:** 구현 역할이 첫 구현 커밋 전에 `git branch --show-current`와 `git rev-parse HEAD`를 실행하고, `progress.md` 로그에 "작업 브랜치"와 "기능 base"로 적습니다.
- **커밋:** 작업 브랜치에 커밋합니다. 에이전트는 브랜치를 만들거나 바꾸지 않습니다.
- **리뷰 범위:** `<기능 base>..HEAD`. 리뷰 뒤 바뀐 코드는 ADR-0017에 따라 마지막으로 리뷰받은 HEAD가 base입니다.
- **검증 대상:** 보고한 커밋 해시입니다.
- **반영:** 에이전트는 push, 머지, PR 생성을 하지 않습니다. 사용자가 정한 대로 사용자가 합니다.
- **정리:** 없습니다.

## 근거

- [agents.md](https://agents.md): 커밋과 PR 지침은 AGENTS.md에 둡니다
- [Claude Code, Memory](https://code.claude.com/docs/en/memory): 프로젝트 지시 파일은 소스 관리로 팀과 공유합니다
- [Codex, Custom instructions with AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md): AGENTS.md는 import 문법이 없는 마크다운입니다. 그래서 방식 문서를 경로로 가리킵니다
- [Pete Hodgson, Feature Toggles](https://martinfowler.com/articles/feature-toggles.html): 판단 지점과 판단 로직을 떼어 놓고, 오래 가는 분기는 Strategy로 나누며, 정적 설정을 소스 관리에 두고, 분기 수를 줄입니다
- 이 하네스의 판단: 선언이 없을 때 기본 방식, 환경으로 추론하지 않음, 기능 도중 변경 금지, 기본 방식에서 브랜치를 정하지 않음
- 관련: ADR-0018
