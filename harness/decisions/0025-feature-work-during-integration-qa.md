---
status: accepted
date: 2026-12-15
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 통합 검증 중에도 기능 개발을 이어 가고, 결함 수정은 별도 worktree에서 하며, 재검증은 최신 main으로 합니다

## 맥락과 문제

ADR-0023은 통합 검증의 결함 수정 브랜치(`fix/<주제>`)를 공유 체크아웃에서 만들게 했습니다. 공유 체크아웃은 한 번에 한 브랜치만 쓸 수 있어서, "통합 검증 중에는 새 기능을 시작하지 않습니다"가 결과로 따라왔습니다. 사실상 코드 동결입니다.

P1 통합 검증(`qa/p1`)을 시작하면서, 검증하는 동안 다음 기능(P2)을 진행할 수 있는지 다시 봤습니다.

- 통합 검증 자체는 고정된 main 커밋으로 만든 QA worktree에서 합니다(ADR-0023). 기능 브랜치의 작업과 섞이지 않습니다.
- 병행이 문제가 되는 것은 결함이 나왔을 때입니다. 수정 브랜치를 어디서 만들지, 수정이 머지된 뒤 무엇을 재검증할지 정해야 합니다.
- worktree에서 `scripts/check.sh`를 돌리면 실패합니다. `compose.yaml`에 `name:`이 없어 Docker Compose가 폴더 이름을 프로젝트 이름으로 씁니다. 그래서 worktree에서는 PostgreSQL을 하나 더 띄우려 하고 5432 포트가 겹칩니다(2026-12-15, `docker compose ls`로 지금 프로젝트 이름이 `loop-harness`임을 확인).
- `scripts/check.sh`는 동시에 두 번 돌릴 수 없습니다. E2E 포트(13000, 18080)가 `frontend/playwright.config.ts`에 고정돼 있고, 테스트 DB와 E2E DB를 함께 씁니다.
- 기능 QA와 통합 검증 QA가 같은 포트(3100, 8180)와 같은 QA DB(`community_board_qa`)를 씁니다(`roles/qa.md` "검증 루프").

## 검토한 선택지

통합 검증 중의 기능 개발:

- 기능 개발을 이어 갑니다. 결함 수정은 별도 worktree에서 하고, 재검증은 최신 main으로 합니다
- 기능 개발을 이어 가되, 기능 PR은 통합 검증이 끝날 때까지 머지하지 않습니다
- 검증할 때 릴리스 브랜치를 떼고, 수정은 main에 넣은 뒤 릴리스 브랜치로 cherry-pick합니다
- 지금처럼 통합 검증 중에는 새 기능을 시작하지 않습니다

## 결정

선택: "기능 개발을 이어 갑니다. 결함 수정은 별도 worktree에서 하고, 재검증은 최신 main으로 합니다". 이유: 통합 검증은 고정 커밋으로 하므로 기능 개발과 섞이지 않습니다. Trunk-Based Development는 릴리스 무렵에도 개발을 늦추거나 동결하지 말라고 하고, 릴리스를 trunk에서 내는 팀은 trunk에서 고쳐 앞으로 나아가라(roll forward)고 합니다. 이 저장소에는 배포가 없어, 릴리스 브랜치로 지킬 대상이 없습니다.

- **기능 개발:** 통합 검증 중에도 PM은 다음 기능의 명세를 시작하고, 기능 PR 흐름(ADR-0020)을 그대로 따릅니다. 기능 PR의 머지도 미루지 않습니다.
- **결함 수정 브랜치:** 구현 역할이 `fix/<주제>`를 공유 체크아웃이 아니라 자기 worktree(`.claude/worktrees/fix-<주제>`)에서 `origin/main`으로 만듭니다. 이 worktree에서 고치고 `scripts/check.sh`를 돌립니다. ADR-0023의 "결함 수정" 중 브랜치를 만드는 곳만 바꿉니다.
- **재검증:** ADR-0023 그대로 QA가 수정 머지 뒤 `origin/main`을 검증 브랜치에 합치고 그 main 커밋으로 재검증합니다. 그 사이 머지된 다른 기능의 코드도 함께 들어옵니다. 영향 분석(이전 검증 main 커밋과 새 main 커밋의 diff)이 그 변경을 잡아 재검증 범위를 넓힙니다. 통합 검증의 결과는 마지막으로 검증한 main 커밋의 상태입니다.
- **적용 조건:** 이 결정은 릴리스 버전을 따로 관리하지 않는 프로젝트(배포가 없거나, main을 곧바로 배포)에 맞습니다. 정해진 버전을 내보내거나(앱 스토어, 설치형, 납품) 여러 버전을 함께 유지하는 프로젝트는 검증한 커밋에 다른 기능이 섞이면 안 되므로 릴리스 브랜치 방식(고정 커밋에서 브랜치를 떼고, 수정은 main에 넣은 뒤 cherry-pick)이 맞습니다. 그 절차는 그런 프로젝트에 이 하네스를 쓸 때 새 ADR로 정합니다. 그 전까지 그런 프로젝트에서는 통합 검증을 시작하기 전에 사용자에게 올립니다.
- **통합 검증 QA의 실행 환경:** 기능 QA와 겹치지 않게 포트 3200(프론트엔드), 8280(백엔드)과 DB `community_board_qa_<묶음>`을 씁니다.

세팅 작업으로 넣을 요구 사항:

- `compose.yaml`에 `name: loop-harness`를 둡니다. 어느 worktree에서 실행해도 지금 쓰는 컨테이너와 볼륨(`loop-harness_db-data`)을 씁니다.
- `scripts/check.sh`는 한 번에 하나만 실행됩니다. 잠금은 모든 worktree가 함께 보는 곳(`git rev-parse --git-common-dir` 아래)에 둡니다. 이미 실행 중이면 그 사실을 출력하고 끝날 때까지 기다립니다. 잠금을 잡은 프로세스가 없으면 잠금을 지우고 진행합니다.
- 같은 PR에서 `AGENTS.md` 검증 명령에 이 두 가지를 더합니다.

세팅 작업이 머지되기 전에는 worktree에서 `scripts/check.sh`를 돌리지 않습니다. 그 사이 결함 수정이 필요하면 사용자에게 올립니다.

### 결과

- 좋은 점: 통합 검증 동안 기능 개발이 멈추지 않습니다.
- 좋은 점: 재검증 절차가 ADR-0023 그대로입니다. 브랜치 종류도 늘지 않습니다.
- 나쁜 점: 수정 전에 다른 기능이 main에 머지되면, 재검증 대상에 그 기능의 코드가 섞여 범위가 넓어집니다. 그 기능의 결함이 통합 검증에서 나올 수 있습니다. 그 결함도 같은 방식으로 `[이슈]`로 남기고, 원인 기능을 함께 적습니다.
- 나쁜 점: 버전을 내보내는 프로젝트에는 그대로 쓸 수 없습니다. 릴리스 브랜치 절차는 아직 없습니다.
- 나쁜 점: 수정 worktree는 의존성을 새로 설치해야 합니다(`scripts/check.sh`가 `node_modules`가 없으면 `npm ci`를 실행합니다).
- 나쁜 점: 여러 세션이 `scripts/check.sh`를 돌리면 잠금 때문에 기다립니다.

### 확인 방법

- 통합 검증 중에 시작한 기능이 있으면, 그 기능 PR이 통합 검증 PR과 상관없이 흐름대로 머지되는지 봅니다.
- 결함 수정마다 `fix/` worktree를 썼고, 공유 체크아웃의 기능 브랜치가 바뀌지 않았는지 봅니다.
- 재검증 기록에 이전 검증 main 커밋과 새 main 커밋, 영향 분석으로 고른 케이스가 있는지 봅니다.

## 선택지별 장단점

### 기능 PR 머지를 통합 검증이 끝날 때까지 미룹니다

- 좋은 점: 재검증 대상에 다른 기능의 코드가 섞이지 않습니다.
- 나쁜 점: 통합이 늦어집니다. Fowler는 통합을 미룰수록 병합이 커지고 위험해진다고 합니다. 머지 시점을 누가 판단할지 규칙이 하나 더 생깁니다.

### 릴리스 브랜치를 떼고 수정을 cherry-pick합니다

- 좋은 점: 검증 기준이 끝까지 고정 커밋과 수정만으로 유지됩니다. 다른 기능의 머지를 막지 않습니다.
- 나쁜 점: 수정마다 cherry-pick PR이 하나 더 생기고, 릴리스 브랜치에도 CI와 보호 규칙이 필요합니다. Fowler는 반대 방향(릴리스 브랜치에서 고친 뒤 main에 합침)이 기본이고, 합치기를 잊으면 결함이 되살아난다고 경고합니다. Trunk-Based Development는 릴리스 브랜치를 꼭 필요할 때만 두라고 합니다.

### 통합 검증 중에는 새 기능을 시작하지 않습니다

- 좋은 점: 바꿀 것이 없고, 실행 환경 충돌도 없습니다.
- 나쁜 점: 통합 검증 동안 기능 개발이 멈춥니다. Trunk-Based Development가 피하라고 하는 동결입니다.

## 참고

- [Trunk-Based Development, Branch for release](https://trunkbaseddevelopment.com/branch-for-release/): 릴리스 무렵에도 개발을 늦추거나 동결하지 않음. 수정은 trunk에서 하고 릴리스 브랜치로 cherry-pick. 브랜치는 꼭 필요할 때만
- [Trunk-Based Development, Release from trunk](https://trunkbaseddevelopment.com/release-from-trunk/): 자주 릴리스하는 팀은 릴리스 브랜치 없이 trunk에서 고쳐 앞으로 나아감
- [A successful Git branching model (nvie)](https://nvie.com/posts/a-successful-git-branching-model/): 릴리스 브랜치에는 새 기능을 넣지 않고, 다음 기능은 develop에서 이어 감
- [Martin Fowler, Patterns for Managing Source Code Branches](https://martinfowler.com/articles/branching-patterns.html): Release Branch는 안정화가 필요할 때 둠. 통합을 미룰수록 위험이 커짐(Integration Frequency)
- [GitLab Flow](https://about.gitlab.com/topics/version-control/what-is-gitlab-flow/): 공개 API가 있는 팀은 여러 버전을 유지해야 할 수 있음(적용 조건의 근거)
- [Claude Code, Run parallel sessions with worktrees](https://code.claude.com/docs/en/worktrees): 병행 세션은 세션마다 worktree. worktree마다 개발 환경을 새로 준비해야 함
- 확인하지 못한 것: Fowler 글은 Release Branch, Release-Ready Mainline 절을 원문 대신 요약으로만 읽었습니다
- 이 하네스의 판단: 재검증을 최신 main으로 하는 것, 적용 조건을 릴리스 버전 관리 여부로 나누는 것, 통합 검증 QA의 포트와 DB, `scripts/check.sh` 잠금 방식
- 관련: ADR-0020(기능 PR), ADR-0021(재검증 범위), ADR-0023(이 ADR이 "결함 수정"의 브랜치 위치와 "통합 검증 중에는 새 기능을 시작하지 않습니다"를 바꿈), 가이드 `harness/integration/pr.md` "통합 검증", `harness/roles/qa.md` "통합 검증"
