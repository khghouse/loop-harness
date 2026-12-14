---
status: accepted
date: 2026-12-14
decision-makers: 프로젝트 오너
consulted: Claude (원인 분석, 제안)
confidence: medium
---

# 명세와 구현을 기능 PR 하나에 담고, 명세는 대화로 확정합니다

## 맥락과 문제

ADR-0019는 명세 PR과 구현 PR을 나눴습니다. 처음 시험한 CB-US-5(`post-writing`)의 명세 PR(khghouse/loop-harness#4)에서 CI `check`가 실패했습니다.

- 명세에는 계약 변경(`contracts/posts.yaml`, `common.yaml`)이 들어 있습니다. 계약은 생성 코드의 원본입니다(docs ADR-0004).
- `scripts/check.sh`는 계약과 생성 코드가 다르면 실패합니다("생성 코드가 원본과 달랐다").
- 생성 코드를 다시 만들어도 통과하지 않습니다. 새 API가 `api.StrictServerInterface`에 추가되는데, 구현이 없어 `backend/internal/server`가 컴파일되지 않습니다.

계약을 바꾸는 명세는 구현 없이 CI를 통과할 수 없습니다. 거의 모든 기능이 계약을 바꿉니다. 명세 PR을 머지하면 기능 PR이 머지될 때까지 main의 CI가 실패한 채로 남고, 필수 상태 검사를 켜면 명세 PR을 머지할 수 없습니다.

## 결정 동인

- main의 CI는 항상 통과해야 합니다.
- 명세 리뷰는 계약까지 함께 봐야 합니다. 리뷰어는 plan과 계약이 맞는지 확인합니다.
- 사용자가 개입하는 횟수를 늘리지 않습니다.

## 검토한 선택지

- 명세와 구현을 기능 PR 하나에 담고, 명세는 대화로 확정합니다
- 계약만 구현 PR로 옮기고, 명세 PR에는 문서만 담습니다
- 명세 PR은 CI 실패를 허용하고 머지합니다(ADR-0019 그대로)

## 결정

선택: "명세와 구현을 기능 PR 하나에 담고, 명세는 대화로 확정합니다".

- 계약 변경과 그 구현이 같은 PR에 있으므로 main에는 둘이 함께 들어갑니다. main의 CI가 깨지지 않습니다.
- 명세 리뷰는 지금처럼 계약을 포함해 합니다.
- 사용자 개입은 세 번으로 같습니다: 명세 확정(대화), 완료 확인, 기능 PR 머지.
- ADR-0019에서 이 선택지를 뺀 이유는 "기능이 머지될 때까지 main에 확정 명세가 없다"였습니다. 한 체크아웃에서 기능을 하나씩 진행하므로(ADR-0018) 그 명세를 main에서 읽을 다른 기능이 없습니다. CI가 깨지는 손해가 더 큽니다.

흐름:

- **명세:** PM이 최신 main에서 `feature/<기능 폴더 이름>`을 만들고 명세를 씁니다. 명세 리뷰가 끝나면 push하고 draft PR을 엽니다. 사용자는 PR의 변경 내용으로 명세를 검토하고 대화로 확정합니다. 확정하면 PM이 `plan.md` 상태를 `확정`으로 바꾸고, 그 커밋 해시를 `progress.md`에 "명세 확정 커밋"으로 적습니다.
- **명세 단계의 CI:** 계약을 바꾸면 구현 전까지 CI가 실패합니다. draft PR이므로 머지되지 않습니다. 명세 단계에서는 CI 결과를 보지 않습니다.
- **구현 시작:** 구현 역할은 같은 기능 브랜치에서 이어 갑니다. 브랜치와 PR URL만 확인합니다.
- **리뷰 범위:** `<명세 확정 커밋>..HEAD`. PR diff에는 명세 문서도 있으므로 merge-base를 base로 쓰지 않습니다. 리뷰 뒤 바뀐 코드는 ADR-0017대로 마지막으로 리뷰받은 HEAD가 base입니다.
- 검증 대상, 반영, 정리, 세팅 작업, CI, main 보호는 ADR-0019와 같습니다.

### ADR-0019에서 유지하는 것과 바꾸는 것

- 유지: main은 PR로만 받는 것, main 보호(ruleset) 설정값, 하네스 변경과 세팅 작업의 PR, CI 워크플로 요구 사항, 검증 대상에서 CI 통과를 보는 것, 그리고 ADR-0019가 ADR-0018에서 유지한 것
- 바꿈: 명세 PR(`spec/<기능 폴더 이름>`)과 명세 PR 머지로 확정하던 것, 명세 PR 머지 뒤 PM이 기능 브랜치와 draft PR을 만들던 것, 리뷰 범위 base(merge-base에서 명세 확정 커밋으로)

### 진행 중인 CB-US-5 처리

GitHub에서 브랜치 이름을 바꾸면, 그 브랜치를 head로 쓰는 열린 PR은 닫힙니다. 그래서 PR #4는 이어 쓰지 않고 새 draft PR을 엽니다.

1. 이 ADR의 하네스 PR이 머지됩니다.
2. PM이 로컬에서 `git branch -m spec/post-writing feature/post-writing`으로 이름을 바꾸고, `git merge origin/main`으로 새 규칙 문서를 받습니다.
3. PM이 `feature/post-writing`을 push하고 draft PR을 엽니다. PR #4 닫기와 원격 `spec/post-writing` 삭제는 사용자가 합니다.
4. 사용자가 새 PR의 명세를 대화로 확정합니다. 이미 `확정`으로 바꾼 `plan.md`는 그대로 두고, PM이 확정 기록을 커밋합니다.

### 결과

- 좋은 점: main에는 계약과 구현이 함께 들어가 CI가 깨지지 않습니다.
- 좋은 점: 기능마다 PR이 하나로 줄어듭니다. ADR-0019의 나쁜 점 "기능마다 PR이 둘"이 없어집니다.
- 나쁜 점: 기능이 머지될 때까지 main에 그 기능의 확정 명세가 없습니다. 기능을 동시에 여러 개 진행하게 되면 다시 봅니다.
- 나쁜 점: 명세 확정이 PR 머지가 아니라 대화라서 GitHub에 남지 않습니다. 기록은 `progress.md`의 명세 확정 커밋입니다.
- 나쁜 점: 명세 단계의 draft PR은 CI가 실패한 채로 있습니다. 실패가 명세 단계 때문인지 결함 때문인지는 구현을 시작한 뒤에야 가려집니다.

### 확인 방법

- CB-US-5에서 PR이 하나인지, `progress.md`에 명세 확정 커밋이 있는지, 코드 리뷰 범위가 `<명세 확정 커밋>..HEAD`인지 봅니다.
- 기능 PR이 머지된 뒤 main push의 CI가 통과하는지 봅니다.

## 선택지별 장단점

### 계약만 구현 PR로 옮깁니다

- 좋은 점: 명세 문서는 PR 머지로 확정하고 main에 남습니다.
- 나쁜 점: 명세 리뷰 때 계약을 볼 수 없습니다. 리뷰어가 plan과 계약이 맞는지 확인할 수 없고, 사용자도 API 설계를 명세 단계에서 보지 못합니다.

### 명세 PR은 CI 실패를 허용합니다

- 좋은 점: ADR-0019 그대로라 바꿀 것이 없습니다.
- 나쁜 점: 명세 PR 머지부터 기능 PR 머지까지 main의 CI가 실패합니다. 필수 상태 검사를 켤 수 없습니다.

## 참고

- [Spec Kit, specify 명령](https://raw.githubusercontent.com/github/spec-kit/main/templates/commands/specify.md): 명세를 시작할 때 만든 기능 브랜치 하나에서 명세와 구현을 이어 갑니다
- [GitHub, About pull requests (draft)](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests#draft-pull-requests): draft PR은 머지할 수 없습니다
- [GitHub, Renaming a branch](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-branches-in-your-repository/renaming-a-branch): 이름을 바꾼 브랜치를 head로 쓰는 열린 PR은 닫힙니다
- 근거가 된 실행 결과: khghouse/loop-harness#4의 CI run 49264970317("생성 코드가 원본과 달랐다"), `backend/internal/server/server.go`의 `var _ api.StrictServerInterface = (*Server)(nil)`
- 이 하네스의 판단: 리뷰 범위 base를 명세 확정 커밋으로 둠, 명세 단계에서 CI 결과를 보지 않음, 진행 중인 CB-US-5의 처리 순서
- 대체: ADR-0019
- 관련: ADR-0004(docs, 계약에서 코드 생성), ADR-0017, ADR-0018
