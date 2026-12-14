---
status: accepted
date: 2026-12-15
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 통합 검증의 결함은 main에서 결함마다 PR로 고치고, 검증 기록은 문서만 담은 PR로 올립니다

## 맥락과 문제

P1 기능(`post-reading`, `member-auth`, `post-writing`)이 모두 main에 머지되어 첫 통합 검증을 할 차례입니다(`roles/qa.md` "통합 검증").
통합 검증은 기능에 속하지 않습니다. 그래서 PR 방식(ADR-0020)의 기능 PR 흐름이 맞지 않고, 다음이 정해져 있지 않습니다.

- main은 PR로만 받습니다(ADR-0019). 통합 검증 기록(`docs/specs/<project>/qa/`)을 어느 브랜치에 커밋하는지
- 통합 검증에서 찾은 결함을 누가 어느 브랜치에서 고치고, 어떻게 리뷰하고 검증하는지
- 에이전트가 push할 수 있는 브랜치(`pr.md` "반영" 4번은 기능 브랜치와 세팅 브랜치만 허용합니다)

이 저장소에는 배포도 릴리스 브랜치도 없습니다. main이 trunk입니다.

## 검토한 선택지

- 결함은 main에서 결함마다 `fix/<주제>` PR로 고치고, 검증 기록은 `qa/<묶음>` 브랜치의 문서 전용 PR로 올립니다
- 안정화 브랜치 하나(`qa/<묶음>`)에 검증 기록과 결함 수정을 모두 담아 PR 하나로 올립니다(릴리스 브랜치 방식)
- 검증 기록과 결함 수정을 모두 결함마다의 PR로 올립니다(기록 전용 브랜치 없음)

## 결정

선택: "결함은 main에서 결함마다 PR로 고치고, 검증 기록은 문서 전용 PR로 올립니다". 이유: Trunk-Based Development는 버그를 trunk에서 재현하고 테스트와 함께 trunk에서 고치라고 하고, 릴리스 브랜치에서 고치면 trunk로 돌아오지 않을 수 있다고 경고합니다. GitHub flow는 서로 관련 없는 변경을 브랜치로 나누라고 합니다. 검증 기록은 검증 내내 쌓이지만 결함 수정은 각각 따로 끝나므로, 둘을 다른 PR로 둡니다.

- **검증 브랜치:** QA가 `qa/<묶음>`(예: `qa/p1`, `qa/release-1`)을 `origin/main`에서 만듭니다. 공유 체크아웃이 아니라 자기 worktree(`.claude/worktrees/qa-<묶음>`)에서 만들고, 그 worktree에서 기록을 쓰고 앱도 띄웁니다. 이 브랜치에는 문서만 커밋합니다. draft PR로 엽니다.
- **검증 대상:** 검증 브랜치에 합친 `origin/main` 커밋입니다. 검증 브랜치에는 문서만 있으므로 앱 코드는 그 main 커밋과 같습니다. QA는 그 main 커밋의 CI가 통과했는지 확인합니다.
- **결함 기록:** QA는 결함을 `qa/progress.md`에 `[이슈]`로 남기고 사용자에게 보고합니다. 기능의 `progress.md`는 고치지 않습니다. 수정 브랜치와 같은 파일을 고치지 않기 위해서입니다.
- **결함 수정:** 사용자가 구현 세션을 열면, 구현 역할이 공유 체크아웃에서 `fix/<주제>`를 `origin/main`에서 만듭니다. 재현 테스트를 먼저 쓰고 고친 뒤, draft PR로 엽니다. 기록은 원인 기능의 `progress.md`에 남깁니다.
- **수정의 리뷰 범위:** `<수정 base>..HEAD`. 수정 base는 브랜치를 만든 `origin/main` 커밋이고, 원인 기능의 `progress.md`에 적습니다. 리뷰 뒤 바뀐 코드는 ADR-0021을 따릅니다.
- **수정 반영:** CI가 통과하면 구현 역할이 draft를 풀고 사용자에게 머지를 요청합니다. 사용자가 머지합니다. QA는 머지 전에 수정 브랜치를 검증하지 않습니다.
- **재검증:** 사용자가 수정 PR 머지를 알리면, QA는 검증 브랜치에 `origin/main`을 합치고 그 main 커밋으로 재검증합니다. 범위는 ADR-0021(확인 테스트와 영향 분석)을 따르고, 영향 분석의 diff는 이전 검증 main 커밋과 새 main 커밋 사이입니다.
- **후속 일:** 통합 검증에는 PM이 없습니다. 사용자가 "이번에 고치지 않음"으로 정한 결함과 범위 밖 항목은 QA가 검증 브랜치에서 `follow-ups.md`(ADR-0022)에 기록합니다.
- **완료:** 차단 결함이 없으면 QA가 완료 기록을 커밋하고 push합니다. CI가 통과하면 draft를 풀고 사용자에게 머지를 요청합니다. 사용자가 머지하면 QA가 worktree와 로컬 브랜치를 지웁니다.
- **push 범위:** 에이전트가 push하는 브랜치는 `feature/`, `setup/`, `qa/`, `fix/`입니다.

기본 방식은 브랜치를 정하지 않으므로, QA는 보고받은 커밋으로 검증하고 기록과 수정은 작업 브랜치에 커밋합니다.

### 결과

- 좋은 점: 결함 수정이 검증이 끝나기를 기다리지 않고 main에 들어갑니다. 각 수정이 작은 PR이라 리뷰와 CI 범위가 작습니다.
- 좋은 점: QA 기록과 수정 기록이 서로 다른 파일이라 두 브랜치가 충돌하지 않습니다.
- 좋은 점: QA는 늘 main 커밋을 검증하므로, 통합 검증 결과가 main의 상태를 그대로 말합니다.
- 나쁜 점: 수정이 결함을 고치지 못했으면 main에 들어간 뒤에야 압니다. 재현 테스트, 코드 리뷰, CI로 줄이고, 못 고쳤으면 새 수정 PR을 엽니다.
- 나쁜 점: 브랜치 종류가 둘 늘고(`qa/`, `fix/`), QA 세션이 worktree를 두 용도(기록과 실행)로 씁니다.
- 나쁜 점: 수정 브랜치는 공유 체크아웃을 씁니다. 다른 기능 브랜치가 진행 중이면 만들 수 없어, 통합 검증 중에는 새 기능을 시작하지 않습니다.

### 확인 방법

- P1 통합 검증에서 main에 PR 밖 커밋이 없고, 결함마다 `fix/` PR이 하나씩 있는지 봅니다.
- `qa/p1` PR의 diff가 문서만인지 봅니다.
- 수정마다 원인 기능 `progress.md`에 수정 base와 리뷰 범위가 있는지 봅니다.

## 선택지별 장단점

### 안정화 브랜치 하나에 기록과 수정을 모두 담습니다

- 좋은 점: PR이 하나라 관리할 것이 적습니다. git-flow의 릴리스 브랜치와 같습니다.
- 나쁜 점: 검증이 끝날 때까지 수정이 main에 들어가지 않습니다. 문서와 코드가 한 PR에 섞여 리뷰 범위를 따로 잡아야 합니다.
- 나쁜 점: 릴리스 브랜치에서 고치는 것은 Trunk-Based Development가 피하라는 방식입니다. 이 저장소에는 배포할 릴리스가 없어 안정화 브랜치를 둘 이유도 없습니다.

### 기록도 결함마다의 PR로 올립니다

- 좋은 점: 브랜치 종류가 하나만 늡니다.
- 나쁜 점: 결함이 없는 흐름의 검증 결과를 올릴 곳이 없습니다. 기록이 여러 PR에 흩어져 통합 검증 한 회차를 한 곳에서 볼 수 없습니다.

## 참고

- [Trunk-Based Development, Branch for release](https://trunkbaseddevelopment.com/branch-for-release/): 버그는 trunk에서 재현하고 테스트와 함께 고침. 릴리스 브랜치에서 고치지 않음
- [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow): 서로 관련 없는 변경마다 브랜치를 따로 만듦
- [A successful Git branching model (nvie)](https://nvie.com/posts/a-successful-git-branching-model/): 릴리스 브랜치에서 버그를 고치고 develop로 되돌림. 2020년 주석에서 계속 배포하는 웹 앱에는 GitHub flow를 권함(기각한 선택지의 근거)
- [Martin Fowler, Patterns for Managing Source Code Branches](https://martinfowler.com/articles/branching-patterns.html): Healthy Branch, 릴리스 브랜치(Release Branch 절은 원문을 끝까지 확인하지 못함)
- 이 하네스의 판단: 브랜치 이름 `qa/<묶음>`, `fix/<주제>`, 검증 기록을 문서 전용 PR로 따로 두는 것(네 출처 모두 테스트 기록의 위치는 다루지 않음), QA가 수정 브랜치를 머지 전에 검증하지 않는 것, 결함을 `qa/progress.md`에만 기록하는 것, 통합 검증의 후속 일을 QA가 기록하는 것
- 관련: ADR-0019(main은 PR로만), ADR-0020(기능 PR 하나), ADR-0021(리뷰 뒤 변경과 재검증), ADR-0022(후속 일 목록), 가이드 `harness/integration/pr.md`, `harness/roles/qa.md`
