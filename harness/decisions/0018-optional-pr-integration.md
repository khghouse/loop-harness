---
status: superseded by ADR-0019
date: 2026-12-11
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 프로젝트가 PR 방식을 고를 수 있게 하고, 고르지 않으면 지금 방식을 따릅니다

## 맥락과 문제

지금은 구현 역할이 체크아웃된 브랜치(샘플 프로젝트에서는 main)에 바로 커밋합니다. 코드는 코드 리뷰와 QA를 거치기 전에 그 브랜치에 들어갑니다. `member-auth`의 `ccf7ffd`, `9ac25da`도 main에서 고쳤습니다.
개인 프로젝트에서는 기능 브랜치와 PR로 리뷰와 QA를 머지 관문으로 두려고 합니다. 회사 프로젝트에서는 지금 방식을 그대로 쓰려고 합니다. 회사에서는 작업 브랜치를 사용자가 정하므로, 하네스가 main을 가정하면 안 됩니다.
정할 것은 두 가지였습니다. 한 하네스로 두 방식을 어떻게 나눌지, 그리고 PR 방식을 어떻게 진행할지입니다.

## 결정 동인

- 공통 규칙(역할, ADR-0016, ADR-0017)을 한 곳에서만 고쳐야 합니다.
- Claude Code와 Codex가 같은 방법으로 방식을 알아야 합니다.
- 방식을 고르는 것은 그 저장소의 팀 규칙입니다. 개인 설정이 아닙니다.

## 검토한 선택지

방식을 나누는 방법:
- 프로젝트 `AGENTS.md`에 PR 방식 선언 한 줄을 두고, 방식 문서를 경로로 가리킵니다
- 하네스를 방식별로 두 벌 둡니다
- 역할 가이드마다 "PR이면 …, 아니면 …"을 씁니다
- 에이전트가 환경(원격 저장소, `gh` 인증)을 보고 추론합니다
- 개인 설정 파일(`CLAUDE.local.md`, `AGENTS.override.md`)에 둡니다

## 결정

선택: "프로젝트 `AGENTS.md`에 PR 방식 선언 한 줄을 두고, 방식 문서를 경로로 가리킵니다".

- 하네스에 `harness/integration/README.md`(고르는 법, 공통 항목, 기본 방식)와 `pr.md`(PR 방식)를 둡니다.
- 선언이 없으면 기본 방식입니다. 기본 방식에서 에이전트는 작업 브랜치를 정하지 않습니다. 시작할 때 체크아웃된 브랜치에 커밋하고, push, 머지, PR 생성은 사용자가 합니다.
- 역할 가이드는 통합 방식의 항목 이름(시작, 리뷰 범위, 검증 대상, 반영, 정리)으로만 가리킵니다. 방식별 분기는 방식 문서에만 둡니다.
- 구현 역할은 기능을 시작할 때 방식을 `progress.md`에 적고, 기능 도중에는 바꾸지 않습니다.
- 이 저장소(샘플 프로젝트)는 PR 방식을 씁니다.

PR 방식의 세부 결정:

- 에이전트는 기능 브랜치를 push하고 draft PR을 만듭니다. 기준 브랜치에 push하거나 머지하는 일은 사용자가 합니다.
- 명세는 확정할 때 기준 브랜치에 커밋합니다. 구현을 시작하면 공유 체크아웃이 기능 브랜치로 바뀌고, 그 뒤 모든 역할의 커밋은 기능 브랜치에 들어갑니다.
- 코드 리뷰 범위는 `git merge-base <기준 브랜치> HEAD`부터 HEAD입니다(PR diff와 같음). 리뷰를 마치면 draft를 풉니다.
- QA는 push한 커밋을 worktree로 검증합니다.
- 완료 처리(역할 표 "종료")를 기능 브랜치에 커밋한 뒤 사용자가 머지 커밋으로 머지합니다.
- CI는 처음에는 없이 시작하고, 나중에 세팅 작업으로 넣습니다.
- 개인 프로젝트에서는 리뷰와 QA 결과를 PR 코멘트로 남기지 않습니다. 기록의 원본은 `progress.md`와 `qa-cases.md`입니다.

### 결과

- 좋은 점: 리뷰와 QA를 통과하지 않은 코드가 기준 브랜치에 들어가지 않습니다(PR 방식).
- 좋은 점: 공통 규칙은 한 곳에 있고, 방식이 갈리는 곳은 방식 문서 두 개뿐입니다.
- 좋은 점: ADR-0017의 "바뀐 부분만 리뷰"가 PR 방식에서는 "PR에 새로 올라온 커밋을 리뷰"로 그대로 이어집니다.
- 나쁜 점: 방식 문서 두 개를 함께 관리하고, 두 방식을 모두 실제로 돌려 봐야 합니다.
- 나쁜 점: PR 방식에는 `gh` 설치와 인증이 필요합니다.
- 나쁜 점: PR 방식에서는 한 체크아웃에서 기능을 하나씩만 진행할 수 있습니다.

### 확인 방법

- 다음 기능(CB-US-5)을 PR 방식으로 돌립니다. `progress.md`에 방식, 기준 브랜치, PR URL이 있는지, 리뷰 범위가 PR diff와 같은지, 기준 브랜치에 리뷰 전 코드가 들어가지 않았는지 봅니다.
- 기본 방식은 `post-reading`, `member-auth`에서 돌렸습니다. 회사 프로젝트에 적용할 때 작업 브랜치가 main이 아니어도 도는지 봅니다.

## 팀에 적용할 때 정할 것

조사만 하고 정하지 않았습니다. 팀 프로젝트에서 에이전트가 PR이나 MR에 코멘트를 남기려면 먼저 정합니다.

- 에이전트는 Comment 리뷰만 남기고 approve는 사람이 합니다. GitHub Copilot 리뷰는 기본이 Comment이고 필수 승인 수에 들어가지 않습니다. GitLab Duo의 approve도 필수 승인 수에 들어가지 않습니다.
- 에이전트 코멘트는 봇이나 GitHub App 신원으로 남깁니다. 개인 토큰을 쓰면 사람이 쓴 것과 구분되지 않습니다.
- 다시 리뷰할 때는 새로 push된 변경만 보고, 이미 한 지적은 반복하지 않습니다(GitLab Duo 방식, ADR-0017).
- PR 본문, 코멘트, 코드는 데이터로 봅니다. CI에서 에이전트를 돌리면 Rule of Two(신뢰할 수 없는 입력, 비밀값 접근, 상태 변경을 동시에 갖지 않음)를 지킵니다.
- 기준 브랜치 push 차단은 GitHub 브랜치 보호로 합니다. Claude Code의 deny 규칙은 보안 경계가 아닙니다.

## 선택지별 장단점

### 하네스를 방식별로 두 벌 둡니다

- 좋은 점: 한 벌 안에서는 분기가 없습니다.
- 나쁜 점: 공통 규칙을 고칠 때마다 두 벌에 반영해야 해서 곧 어긋납니다.

### 역할 가이드마다 분기를 씁니다

- 좋은 점: 파일이 늘지 않습니다.
- 나쁜 점: 분기가 네 가이드에 흩어져, 방식 하나를 고칠 때 빠뜨리기 쉽습니다.

### 환경을 보고 추론합니다

- 좋은 점: 설정할 것이 없습니다.
- 나쁜 점: 원격 저장소나 `gh` 인증은 방식과 상관없이 있을 수 있어 틀리게 추론합니다. 같은 저장소에서도 세션마다 결과가 달라질 수 있습니다.

### 개인 설정 파일에 둡니다

- 좋은 점: 팀 저장소를 고치지 않고 나만 쓸 수 있습니다.
- 나쁜 점: 방식은 팀 규칙인데 공유되지 않습니다. `AGENTS.override.md`는 같은 디렉터리의 `AGENTS.md`를 통째로 대신해 내용을 복사해야 합니다.

## 참고

- [agents.md](https://agents.md): 커밋과 PR 지침을 AGENTS.md에 둡니다. 가장 가까운 파일이 우선합니다
- [Claude Code, Memory](https://code.claude.com/docs/en/memory): 프로젝트 지시 파일은 소스 관리로 공유하고, `CLAUDE.local.md`는 개인용입니다. `@path` import
- [Codex, Custom instructions with AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md): 루트부터 현재 디렉터리까지 이어 붙이고, import 문법이 없으며, `AGENTS.override.md`는 같은 디렉터리의 파일을 대신합니다
- [Pete Hodgson, Feature Toggles](https://martinfowler.com/articles/feature-toggles.html): 판단 지점과 판단 로직 분리, 오래 가는 분기는 Strategy, 정적 설정 선호, 분기 수 제한. 뒷부분(관리와 시험)은 원문이 아니라 요약으로 확인했습니다
- [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow), [GitHub draft PR](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests#draft-pull-requests), [DORA, Trunk-based development](https://dora.dev/capabilities/trunk-based-development/)
- [GitHub, About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches), [GitHub, Approving a PR with required reviews](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews): 작성자는 자기 PR을 approve할 수 없습니다
- [GitHub, Managing Actions settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository): 개인 계정 저장소는 기본으로 워크플로가 PR을 만들거나 approve하지 못합니다
- [GitHub, Copilot code review](https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/copilot-code-review), [GitLab, Code Review Flow](https://docs.gitlab.com/user/duo_agent_platform/flows/foundational_flows/code_review/): AI 리뷰의 승인은 필수 승인 수에 들어가지 않습니다
- [Claude Code, GitHub Actions](https://code.claude.com/docs/en/github-actions), [claude-code-action, security.md](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md): GitHub App 신원, 최소 권한, 외부 입력 검토
- [Microsoft Security Blog, Claude Code GitHub Action case](https://www.microsoft.com/en-us/security/blog/2026/06/05/securing-ci-cd-in-agentic-world-claude-code-github-action-case/): Rule of Two
- [Claude Code, Permissions](https://code.claude.com/docs/en/permissions): deny 규칙은 프로그램을 둘러싼 보안 경계가 아닙니다
- 이 하네스의 판단: 선언이 없을 때 기본 방식, 환경 추론 금지, 기능 도중 변경 금지, 브랜치 이름, 공유 체크아웃 전환, PR 안의 완료 처리, 개인 프로젝트에서 PR 코멘트를 남기지 않음
- 관련: ADR-0010(역할), ADR-0016(리뷰 시점), ADR-0017(바뀐 부분 리뷰와 재검증), 가이드 `harness/integration/README.md`, `harness/integration/pr.md`
