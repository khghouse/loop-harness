---
status: superseded by ADR-0020
date: 2026-12-14
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# main은 PR로만 받고, 명세 PR과 구현 PR을 나누며, CI가 scripts/check.sh를 실행합니다

## 맥락과 문제

ADR-0018로 이 저장소는 PR 방식을 쓰기로 했습니다. 그래도 세 가지가 남았습니다.

- 명세는 확정할 때 기준 브랜치에 바로 커밋합니다. 하네스 변경도 main에 바로 커밋합니다.
- main을 막는 장치가 없습니다. 브랜치 보호도 ruleset도 없어 main에 바로 push할 수 있습니다.
- CI가 없습니다. 검증 증거는 구현 역할이 로컬에서 돌린 `scripts/check.sh` 보고뿐입니다.

사용자는 main을 PR로만 받고, 기능 명세를 시작할 때 main에서 브랜치를 따고, CI를 만들기로 했습니다.
정할 것은 세 가지였습니다. 명세를 어느 PR로 올릴지, main을 무엇으로 막을지, CI가 무엇을 실행할지입니다.

## 결정 동인

- main에는 리뷰와 검증을 거친 변경만 들어가야 합니다. 명세, 코드, 하네스 문서가 모두 해당합니다.
- 차단은 에이전트 지시가 아니라 GitHub 설정으로 해야 합니다. Claude Code의 deny 규칙은 보안 경계가 아닙니다.
- 로컬 검증과 CI가 같은 명령을 써야 합니다. 두 벌이면 어긋납니다.
- 사용자가 개입하는 횟수를 늘리지 않습니다.

## 검토한 선택지

명세를 올리는 방법:
- 명세 PR과 구현 PR을 나눕니다
- 명세와 구현을 PR 하나에 담습니다
- 명세는 지금처럼 main에 바로 커밋합니다(ADR-0018)

main을 막는 방법:
- GitHub ruleset으로 막습니다
- 하네스 규칙만 둡니다

CI가 실행할 것:
- `scripts/check.sh`를 그대로 실행합니다
- 검증 단계를 CI job으로 나누고 DB는 서비스 컨테이너로 띄웁니다

## 결정

선택: "명세 PR과 구현 PR을 나눕니다", "GitHub ruleset으로 막습니다", "`scripts/check.sh`를 그대로 실행합니다".

- 명세 PR 머지가 명세 확정입니다. 구현과 QA는 main에 있는 확정 명세로 시작합니다. SWE at Google 10장은 승인된 설계 문서가 있어야 구현을 시작하고, 문서도 코드처럼 리뷰한다고 합니다.
- ruleset은 GitHub가 서버에서 막습니다. 에이전트가 규칙을 어기거나 사람이 실수해도 main에 들어가지 않습니다.
- `scripts/check.sh`는 docker compose로 DB를 띄웁니다. GitHub의 Ubuntu 24.04 러너에 Docker와 Compose가 있어 그대로 돕니다. 검증 명령이 하나로 유지됩니다.

### main 보호

사용자가 GitHub에서 ruleset으로 설정합니다. 에이전트는 설정하지 않습니다.

- 대상: 기본 브랜치(main)
- Require a pull request before merging. 필수 승인 수는 0입니다. 작성자는 자기 PR을 approve할 수 없고, 이 저장소에서 머지를 판단하는 사람은 사용자 한 명입니다.
- Require status checks to pass: CI job `check`. CI 워크플로 PR이 머지된 뒤에 켭니다.
- Block force pushes, Restrict deletions
- 허용하는 머지 방식: merge commit만
- bypass 목록: 비웁니다. 사용자도 PR로 반영합니다(자체 판단).
- Require branches to be up to date before merging: 켜지 않습니다. 기능을 하나씩 진행해 갈라질 일이 적고, 켜면 하네스 PR이 머지될 때마다 기능 브랜치를 갱신해야 합니다(자체 판단).

### 흐름

- **하네스 변경:** `harness/<주제>` 브랜치에 커밋하고 PR로 올립니다. 사용자가 머지합니다. 역할 세션이 공유 체크아웃을 쓰는 중이면 체크아웃의 브랜치를 바꾸지 않고 worktree에서 작업합니다.
- **명세:** PM이 최신 main에서 `spec/<기능 폴더 이름>` 브랜치를 만들고 명세를 씁니다. 명세 리뷰가 끝나면 `plan.md` 상태를 `확정`으로 바꾸고 명세 PR을 엽니다. 사용자가 명세 PR을 머지하면 확정입니다. 수정 요청이 오면 같은 브랜치에서 고쳐 push합니다.
- **구현 시작:** 명세 PR이 머지되면 PM이 최신 main에서 `feature/<기능 폴더 이름>`을 만듭니다. 명세 확정 기록을 첫 커밋으로 넣어 push하고 draft PR을 엽니다. 그 뒤 구현과 QA 세션을 열도록 사용자에게 안내합니다.
- **구현 이후:** ADR-0018과 같습니다. 더해지는 것은 CI 확인입니다. 구현 역할은 draft를 풀기 전에, QA는 검증 전에, 사용자는 머지 전에 CI 통과를 봅니다.

이 흐름에서 사용자가 개입하는 곳은 세 번입니다: 명세 PR 머지, 완료 확인, 구현 PR 머지.

### CI

- 파일: `.github/workflows/check.yml`. 워크플로는 프로젝트 코드이므로 구현 역할이 세팅 작업으로 첫 CI PR에 넣습니다. 같은 PR에서 `AGENTS.md` 검증 명령에 CI 줄을 더합니다.
- 트리거: main으로 가는 `pull_request`와 main `push`. 경로 필터를 두지 않습니다. 문서만 바꾼 PR도 CI를 돌립니다.
- job 이름 `check`, `runs-on: ubuntu-24.04`로 고정합니다. `ubuntu-latest`는 2026-11부터 다음 LTS로 바뀔 수 있습니다.
- Go와 Node.js 버전은 저장소의 원본을 씁니다. `actions/setup-go`의 `go-version-file: backend/go.mod`, `actions/setup-node`의 `node-version-file: .node-version`.
- Playwright 브라우저는 `npx playwright install --with-deps chromium`으로 설치하고 캐시하지 않습니다. CI에서는 workers 1로 돌리고, job에 타임아웃을 두고, 실패하면 `playwright-report`를 artifact로 올립니다.
- `permissions: contents: read`. 외부 action은 full commit SHA로 고정합니다.

### ADR-0018에서 유지하는 것과 바꾸는 것

- 유지: `AGENTS.md` 선언으로 방식을 고르는 것, 기본 방식, 리뷰 범위(merge-base), 검증 대상(push한 커밋), 완료 처리를 PR 안에서 하는 것, 머지 커밋, PM의 로컬 정리, PR 코멘트 규칙, "팀에 적용할 때 정할 것"
- 바꿈: 명세를 기준 브랜치에 바로 커밋하던 것, 구현 역할이 기능 브랜치와 draft PR을 만들던 것, "CI는 처음에는 없이 시작"
- 통합 방식의 항목 "시작"을 "명세"와 "구현 시작"으로 나눕니다. 명세를 어디에 쌓고 어떻게 확정하는지가 방식마다 달라졌기 때문입니다.

### 적용 순서

1. 이 ADR과 바뀐 문서를 `harness/pr-only-main` 브랜치의 PR로 올립니다. 사용자가 머지합니다.
2. 사용자가 main ruleset을 켭니다. 필수 상태 검사는 아직 켜지 않습니다.
3. 구현 역할이 CI 워크플로 PR을 엽니다. CI가 통과하면 사용자가 머지합니다.
4. 사용자가 `check`를 필수 상태 검사로 추가합니다.
5. CB-US-5를 명세 PR부터 시작합니다.

### 결과

- 좋은 점: 명세, 코드, 하네스 변경이 모두 PR과 CI를 거쳐 main에 들어갑니다. GitHub가 막으므로 에이전트의 실수로 우회되지 않습니다.
- 좋은 점: 로컬과 CI가 같은 `scripts/check.sh`를 씁니다.
- 좋은 점: main에는 확정된 명세만 있습니다. 다른 기능과 통합 검증이 main의 명세를 그대로 참조할 수 있습니다.
- 나쁜 점: 기능마다 PR이 둘이고, 하네스의 작은 수정도 PR을 거칩니다.
  - 줄이는 방법: 명세 PR 머지가 대화로 하던 명세 확정을 대신하므로, 사용자가 하는 단계 수는 같습니다. 하네스 수정은 주제 하나에 PR 하나로 묶고, 오탈자 같은 작은 수정은 다음 하네스 PR에 넣습니다(자체 판단).
- 나쁜 점: 문서만 바꾼 PR도 전체 검증을 기다립니다.
  - 줄이는 방법: public 저장소라 표준 러너는 무료이고, 비용은 기다리는 시간뿐입니다. 경로 필터로 건너뛴 워크플로의 필수 검사는 Pending으로 남아 머지를 막는다고 알려져 있어 지금은 넣지 않습니다(원문 미확인). 첫 CI 시간을 재 보고, 불편하면 문서 전용 빠른 경로를 넣습니다(자체 판단).

### 확인 방법

- CI 워크플로 PR에서 `check`가 통과하고, 걸린 시간을 `harness/progress.md`에 적습니다.
- ruleset을 켠 뒤 `gh api repos/khghouse/loop-harness/rules/branches/main`이 위 규칙을 돌려주는지 봅니다.
- CB-US-5에서 명세 PR과 구현 PR이 따로 있는지, 명세 확정 기록과 완료 기록이 각 PR 안에 있는지, 이 ADR 이후 `git log --first-parent main`에 머지 커밋만 있는지 봅니다.

## 선택지별 장단점

### 명세와 구현을 PR 하나에 담습니다

- 좋은 점: 기능마다 PR이 하나입니다.
- 나쁜 점: 명세 확정을 PR 밖(대화)에서 해야 하고, 확정 전 구현이 같은 브랜치에 쌓일 수 있습니다.
- 나쁜 점: 기능이 머지될 때까지 main에 확정 명세가 없습니다.

### 명세는 main에 바로 커밋합니다

- 좋은 점: ADR-0018 그대로라 바꿀 것이 없습니다.
- 나쁜 점: main을 PR로만 받는 규칙과 충돌합니다. ruleset을 켜면 커밋할 수 없습니다.

### 하네스 규칙만 둡니다

- 좋은 점: GitHub 설정이 필요 없습니다.
- 나쁜 점: 에이전트가 지시를 어기거나 사람이 실수하면 막을 수 없습니다.

### 검증 단계를 CI job으로 나누고 서비스 컨테이너를 씁니다

- 좋은 점: 실패한 단계가 GitHub 화면에 바로 보이고, 단계를 병렬로 돌릴 수 있습니다.
- 나쁜 점: 검증 단계가 `scripts/check.sh`와 워크플로 두 곳에 생겨 어긋납니다. 로컬에서 CI와 같은 검증을 재현하기 어렵습니다.

## 참고

- [GitHub, About rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets), [Available rules for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets), [Creating rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository): PR 필수, 필수 상태 검사, force push 차단, 삭제 제한, 머지 방식 지정, bypass 목록
- [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow): 브랜치, PR, 리뷰 뒤 머지
- [Software Engineering at Google, 10장 Documentation](https://abseil.io/resources/swe-book/html/ch10.html): 승인된 설계 문서가 있어야 작업을 시작하고, 문서도 코드처럼 리뷰합니다
- [DORA, Trunk-based development](https://dora.dev/capabilities/trunk-based-development/): 짧게 사는 브랜치, 활성 브랜치 3개 이하
- [Google eng-practices, Small CLs](https://google.github.io/eng-practices/review/developer/small-cls.html): 변경을 작게 나눠 리뷰합니다
- [Spec Kit, specify 명령](https://raw.githubusercontent.com/github/spec-kit/main/templates/commands/specify.md): 명세를 시작할 때 기능 브랜치를 만듭니다(hook, 선택)
- [Playwright, Continuous Integration](https://playwright.dev/docs/ci), [Setting up CI](https://playwright.dev/docs/ci-intro): `--with-deps`, CI에서 workers 1, 리포트 artifact, 브라우저 캐시 비권장
- [Ubuntu 24.04 runner image](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md): Docker, Docker Compose 포함
- [actions/setup-go](https://github.com/actions/setup-go), [actions/setup-node](https://github.com/actions/setup-node): 버전 파일, 기본 캐시
- [GitHub, Security hardening for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions): 최소 권한, full commit SHA 고정
- [Claude Code, Permissions](https://code.claude.com/docs/en/permissions): deny 규칙은 보안 경계가 아닙니다
- 확인하지 못한 것: 개인 Free 계정 public 저장소의 ruleset 요금제 조건(rulesets API가 빈 목록을 돌려줘 쓸 수 있는 것으로 봅니다), 경로 필터와 필수 검사 Pending 동작의 원문
- 이 하네스의 판단: bypass 목록 비움, 브랜치 최신 요구를 켜지 않음, PM이 구현 브랜치와 draft PR을 만듦, 명세 PR을 열 때 상태를 `확정`으로 바꿈, 하네스 변경을 worktree에서 하는 조건, 줄이는 방법
- 대체: ADR-0018
- 관련: ADR-0016(리뷰 시점), ADR-0017(바뀐 부분 리뷰와 재검증), 가이드 `harness/integration/README.md`, `harness/integration/pr.md`
