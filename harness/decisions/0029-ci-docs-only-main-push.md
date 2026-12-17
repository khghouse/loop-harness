---
status: accepted
date: 2026-12-17
decision-makers: 프로젝트 오너
consulted: Claude (CI 실행 기록 확인, 제안)
confidence: medium
---

# 문서만 바꾼 PR의 머지로 생긴 main push도 CI의 검증 단계를 건너뜁니다

## 맥락과 문제

ADR-0024는 문서(`.md`)만 바꾼 PR에서 검증 단계를 건너뛰게 했지만, main push는 언제나 전체를 돌리게 했습니다. 그래서 하네스 PR처럼 문서만 바꾼 PR도 머지하면 main에서 전체 검증이 다시 돕니다.

- PR #25(`7d1b4bf`, 문서 3개만 바꿈)의 main push가 전체를 돌렸습니다(run 50035099246). 머지 뒤 main CI를 기다리는 규칙(`integration/pr.md` "정리")이 생겨, 이 시간을 사람이 기다리게 됐습니다.
- 문서만 바꾼 머지 커밋은 코드 트리가 직전 main과 같습니다. 직전 main의 push에서 이미 같은 코드로 전체 검증을 돌렸습니다.

결정할 것은 main push에서 문서만 바뀐 경우를 안전하게 가려내는 방법입니다.

## 검토한 선택지

- push 이벤트의 `github.event.before`가 `HEAD^1`과 같을 때만 `HEAD^1`과 `HEAD`를 비교하고, ADR-0024와 같은 규칙으로 판정합니다
- push 이벤트에서 `github.event.before`와 `HEAD`를 비교합니다
- 지금처럼 main push는 언제나 전체를 돌립니다

## 결정

선택: "`github.event.before`가 `HEAD^1`과 같을 때만 비교합니다". 이유: 머지 커밋, squash 머지처럼 커밋 하나를 push한 경우는 `HEAD^1`이 직전 main이라 `fetch-depth: 2`로 충분합니다. 여러 커밋을 push한 경우(rebase 머지), 강제 push, 브랜치 생성은 조건이 맞지 않아 전체를 돌리므로 판정이 틀릴 일이 없습니다.

세팅 작업으로 `.github/workflows/check.yml`에 넣을 요구 사항:

- **push 판정:** `push` 이벤트이고 `github.event.before`가 `HEAD^1`의 해시와 같으면, `git diff --no-renames --name-only HEAD^1 HEAD`로 바뀐 파일을 구합니다. 그 뒤 판정은 `pull_request`와 같습니다(바뀐 파일이 하나 이상이고 모두 `.md`이면 건너뜀).
- **그 밖의 push는 전체를 돌립니다.** `github.event.before`가 `HEAD^1`과 다르거나, `HEAD^1`이 없거나, 바뀐 파일을 구하지 못한 경우입니다. 건너뛰거나 전체를 돌린 이유를 로그에 남깁니다.
- `github.event.before`는 `env`로 넘기고 셸에서 `$`로 읽습니다.
- 트리거, job 이름 `check`, `permissions`, `concurrency`, `fetch-depth: 2`, 판정 단계가 실패하지 않는 것은 ADR-0024 그대로입니다.
- 같은 PR에서 워크플로 머리 주석과 `AGENTS.md` 검증 명령의 CI 줄을 "문서(`.md`)만 바꾼 PR과 그 머지로 생긴 main push는 검증 단계를 건너뜁니다"로 고칩니다.

ADR-0024의 나머지는 그대로입니다. 이 ADR은 ADR-0024 "결정"의 "그 밖에는 전체를 돌립니다" 항목에서 main `push`만 바꿉니다.

### 결과

- 좋은 점: 하네스 PR과 통합 검증 기록 PR(`qa/<묶음>`)은 머지 뒤 main CI도 검증 단계 없이 끝납니다. 머지 뒤 CI를 기다리는 시간이 거의 없습니다.
- 좋은 점: 코드가 있는 기능 PR의 머지는 그대로 전체를 돌리므로, 머지 뒤 CI로 가끔 실패하는 테스트나 다른 PR과의 조합 문제를 찾는 효과는 남습니다.
- 나쁜 점: 직전 main의 CI가 실패한 상태에서 문서만 바꾼 PR을 머지하면, 그 main push는 성공으로 보입니다. 직전 main의 실패는 그 머지를 정리한 역할이 보고합니다(`integration/pr.md` "정리").
- 나쁜 점: 같은 코드로 main CI를 다시 돌려 보는 일이 없어집니다. post-manage에서는 문서 PR #24의 main push(`14f0296`)가 우연히 같은 코드를 다시 돌려, `cb78ce7`의 실패가 가끔 실패하는 테스트임을 보여 줬습니다. 필요하면 `gh run rerun`으로 다시 돌립니다.
- 나쁜 점: ADR-0024와 같이 `.md`를 읽는 검증이 생기면 이 판정을 함께 고쳐야 합니다.

### 확인 방법

- 세팅 PR 머지 뒤 처음 머지하는 문서 전용 PR의 main push에서, 판정 로그가 건너뜀이고 검증 단계가 skipped인지 봅니다.
- 코드가 있는 PR의 main push에서는 `scripts/check.sh`가 실행되는지 봅니다.

## 선택지별 장단점

### `github.event.before`와 `HEAD`를 비교합니다

- 좋은 점: 여러 커밋을 한 번에 push해도 판정할 수 있습니다.
- 나쁜 점: `before`가 `HEAD`에서 멀면 `fetch-depth: 2`로는 받을 수 없어 깊이를 늘려야 합니다. 강제 push나 브랜치 생성에서는 `before`가 없거나 조상이 아니어서 예외 처리가 늘어납니다. 이 저장소의 main push는 PR 머지 하나씩이라 얻는 것이 없습니다.

### main push는 언제나 전체를 돌립니다

- 좋은 점: 판정 규칙이 없어 틀릴 일이 없고, 같은 코드로 다시 돌려 보는 효과가 있습니다.
- 나쁜 점: 문서 PR을 머지할 때마다 3~4분을 기다립니다.

## 참고

- [GitHub, Events that trigger workflows, push](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#push): push 이벤트 페이로드의 `before`(push 전 ref의 커밋)
- 확인하지 못한 것: 위 문서의 원문은 이번에 다시 열어 보지 않았습니다. 세팅 작업에서 실제 push 실행의 `before` 값으로 확인합니다
- 이 하네스의 판단: `before`와 `HEAD^1`이 같을 때만 판정하는 것, 그 밖의 push는 전체를 돌리는 것
- 근거 실행: CI run 50035099246(PR #25 머지, 문서만, main push 전체 실행), 50033609955(PR #24 머지, 문서만, main push 전체 실행)
- 관련: ADR-0024(이 ADR이 main push 항목을 바꿈), ADR-0020, 가이드 `harness/integration/pr.md` "CI"
