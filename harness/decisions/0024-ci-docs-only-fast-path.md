---
status: accepted
date: 2026-12-15
decision-makers: 프로젝트 오너
consulted: Claude (CI 실행 시간 측정, 레퍼런스 조사, 제안)
confidence: medium
---

# 문서만 바꾼 PR은 CI의 검증 단계를 건너뛰고, PR의 이전 실행은 취소합니다

## 맥락과 문제

ADR-0019 "CI"는 경로 필터를 두지 않고, 문서만 바꾼 PR도 전체 검증을 돌리게 했습니다. ADR-0020도 이 요구 사항을 유지했습니다. 그때 "첫 CI 시간을 재 보고, 불편하면 문서 전용 빠른 경로를 넣는다"고 남겼습니다.

측정 결과는 다음과 같습니다(2026-12-14~15).

- `check` 한 번은 보통 151~194초입니다. 그중 setup-go 27초, `npm ci`와 Playwright 설치 32~44초, `scripts/check.sh` 85~98초입니다.
- 하네스 PR(khghouse/loop-harness#7, #8)은 문서만 바꿨는데도 매번 전체를 돌렸습니다. #8은 Playwright 설치가 226초 걸려 384초가 됐습니다.
- 기능 PR(khghouse/loop-harness#6)에서는 CI가 12번 돌았습니다. 대부분 역할의 기록 커밋이었고, 앞선 실행이 끝나기 전에 다음 push가 이어지기도 했습니다.

결정할 것은 문서만 바꾼 PR을 빨리 끝내는 방법과, 같은 PR의 겹친 실행을 줄이는 방법입니다. 나중에 `check`를 필수 상태 검사로 켜도 머지가 막히지 않아야 합니다.

## 검토한 선택지

문서 전용 빠른 경로:

- `check` job 안에서 바뀐 파일을 셸로 구하고, 문서만 바뀌었으면 검증 단계를 `if`로 건너뜁니다
- 워크플로 트리거에 `paths-ignore: ['**.md']`를 둡니다
- `dorny/paths-filter`로 바뀐 파일을 구하는 job을 두고, 검증 job과 필수 검사 job을 나눕니다
- 마지막 push에서 바뀐 파일만 보고 건너뜁니다
- 지금처럼 모든 PR에서 전체를 돌립니다

겹친 실행:

- `concurrency`로 같은 PR의 이전 실행을 취소합니다
- 두지 않습니다

## 결정

선택: "`check` job 안에서 바뀐 파일을 셸로 구하고 검증 단계를 건너뜁니다"와 "`concurrency`로 같은 PR의 이전 실행을 취소합니다". 이유: GitHub는 경로 필터로 건너뛴 워크플로의 필수 검사를 Pending으로 남겨 머지를 막지만, 조건으로 건너뛴 것은 성공으로 봅니다. 셸 한 줄이면 외부 action과 권한을 늘리지 않아도 됩니다.

세팅 작업으로 `.github/workflows/check.yml`에 넣을 요구 사항:

- **트리거는 그대로입니다.** main으로 가는 `pull_request`와 main `push`. 경로 필터를 두지 않습니다.
- **바뀐 파일:** `actions/checkout`을 `fetch-depth: 2`로 받습니다. `pull_request` 이벤트의 HEAD는 PR을 main에 합친 머지 커밋이고 첫 부모가 main이므로, `git diff --name-only HEAD^1 HEAD`가 PR 전체에서 바뀐 파일입니다.
- **문서만 바뀐 경우:** `pull_request` 이벤트이고, 바뀐 파일이 하나 이상이며, 모두 `.md`로 끝날 때만입니다. 이때 Go와 Node.js 설정, 의존성과 Playwright 설치, `scripts/check.sh` 단계를 건너뛰고, 건너뛴 이유와 파일 목록을 로그에 남깁니다.
- **그 밖에는 전체를 돌립니다.** main `push`, 바뀐 파일 목록이 비었거나 구하지 못한 경우, `.md`가 아닌 파일이 하나라도 있는 경우입니다. 계약(`*.yaml`)은 코드 생성의 원본이므로 문서로 보지 않습니다.
- **job 이름 `check`와 `permissions: contents: read`는 그대로입니다.** job을 나누지 않으므로 필수 검사 이름이 바뀌지 않습니다.
- **concurrency:** `group: ${{ github.workflow }}-${{ github.head_ref || github.run_id }}`, `cancel-in-progress: true`. `pull_request` 실행만 같은 브랜치끼리 묶여 이전 실행이 취소됩니다. main `push`는 `github.head_ref`가 없어 실행마다 그룹이 달라 취소되지 않습니다.
- 같은 PR에서 `AGENTS.md` 검증 명령의 CI 줄에 "문서(`.md`)만 바꾼 PR은 검증 단계를 건너뜁니다"를 더합니다.

ADR-0019 "CI"의 나머지(러너 고정, 버전 파일, Playwright 설치와 캐시하지 않음, workers 1, 타임아웃, 보고서 artifact, SHA 고정)는 그대로입니다.

### 결과

- 좋은 점: 하네스 PR과 통합 검증 기록 PR(`qa/<묶음>`, ADR-0023)처럼 문서만 바꾸는 PR은 검증 단계 없이 끝납니다.
- 좋은 점: 기능 PR에서 앞선 실행이 끝나기 전에 push하면 앞선 실행이 취소되어, 마지막 커밋의 결과만 남습니다.
- 좋은 점: 필수 검사를 켜도 `check`가 항상 보고하므로 머지가 막히지 않습니다.
- 나쁜 점: 기능 PR은 PR 전체에 코드가 있어, 문서만 고친 커밋에서도 전체를 돕니다. 기능 PR에서 줄어드는 것은 겹친 실행뿐입니다.
- 나쁜 점: `.md`를 읽는 검증이 생기면 이 판정을 함께 고쳐야 합니다. 지금 `scripts/check.sh`는 `.md`를 읽지 않습니다.
- 나쁜 점: 취소된 실행은 PR 화면에 cancelled로 남습니다. 마지막 실행의 결과를 봅니다.

### 확인 방법

- 세팅 PR 머지 뒤 처음 여는 하네스 PR에서 `check`가 성공하고, 검증 단계가 skipped인지 봅니다.
- 코드가 있는 PR과 main push에서는 `scripts/check.sh`가 실행되는지 봅니다.
- 같은 PR에 연달아 push했을 때 이전 실행이 cancelled가 되는지 봅니다.

## 선택지별 장단점

### 워크플로 트리거에 `paths-ignore`를 둡니다

- 좋은 점: 가장 간단하고, 문서 PR에서는 러너를 쓰지 않습니다.
- 나쁜 점: 필수 검사를 켜면 문서 PR의 `check`가 Pending으로 남아 머지할 수 없습니다.

### `dorny/paths-filter`로 job을 나눕니다

- 좋은 점: 경로 규칙을 선언형으로 쓰고, 영역별로 job을 나누기 쉽습니다.
- 나쁜 점: 외부 action이 하나 늘고, `pull-requests: read` 권한이 필요합니다. 필수 검사 job을 따로 두고 `needs`와 `always()`로 결과를 모아야 해 구조가 커집니다. 지금은 영역이 "문서냐 아니냐" 하나라 셸로 충분합니다.

### 마지막 push에서 바뀐 파일만 봅니다

- 좋은 점: 기능 PR의 기록 커밋도 빨라집니다.
- 나쁜 점: 앞선 코드 커밋이 CI에 실패한 뒤 문서 커밋을 올리면, 그 커밋의 `check`가 성공으로 보입니다. 필수 검사가 실패를 가리게 됩니다.

### 지금처럼 모든 PR에서 전체를 돌립니다

- 좋은 점: 판정 규칙이 없어 틀릴 일이 없습니다.
- 나쁜 점: 문서 PR마다 3분, 느릴 때는 6분을 기다립니다.

## 참고

- [GitHub, Troubleshooting required status checks](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks): 경로 필터로 건너뛴 워크플로의 검사는 Pending으로 남아 머지를 막음. 조건으로 건너뛴 job은 Success로 보고됨
- [GitHub, Workflow syntax](https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions): `paths`로 건너뛴 워크플로의 검사는 Pending으로 남음. `concurrency`의 `cancel-in-progress`
- [GitHub, Control workflow concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency): `github.head_ref || github.run_id`로 PR 실행만 취소하는 그룹
- [dorny/paths-filter](https://github.com/dorny/paths-filter): REST API로 바뀐 파일을 구하고 `pull-requests: read`가 필요함(기각한 선택지)
- [Playwright, Continuous Integration](https://playwright.dev/docs/ci): 브라우저 캐시는 복원 시간이 다운로드와 비슷해 권하지 않음(ADR-0019 그대로)
- 확인하지 못한 것: 워크플로 문법 문서의 `jobs.<job_id>.if` 절 원문. 조건으로 건너뛴 job이 Success라는 것은 troubleshooting 문서의 원문으로 확인함
- 이 하네스의 판단: 문서 판정을 `.md` 확장자로만 하는 것, 판정을 구하지 못하면 전체를 돌리는 것, job을 나누지 않는 것
- 근거 실행: CI run 49315621817(main, 186초), 49284511707(PR #6, 179초), 49319225559(PR #8, 384초)
- 관련: ADR-0019 "CI"(이 ADR이 트리거 항목의 "문서만 바꾼 PR도 CI를 돌립니다"를 바꿈), ADR-0020, ADR-0023, 가이드 `harness/integration/pr.md` "CI"
