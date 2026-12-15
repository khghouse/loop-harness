---
status: accepted
date: 2026-12-16
decision-makers: 프로젝트 오너
consulted: Claude (회고, 제안)
confidence: high
---

# 기능 PR의 draft는 완료 기록까지 넣은 뒤 PM이 풉니다

## 맥락과 문제

ADR-0019와 ADR-0020에서는 구현 역할이 코드 리뷰와 CI를 마친 뒤 `gh pr ready`로 draft를 풀고 완료를 보고합니다. 이때부터 PR은 머지할 수 있는 상태입니다. 그런데 그 뒤에도 기능 브랜치에는 커밋이 더 들어갑니다. QA 결과와 최종 판정, PM 결정, 완료 기록(역할 표 "종료")입니다. main ruleset은 아직 꺼져 있어서(2026-12-14 사용자 결정) GitHub도 머지를 막지 않습니다.

댓글 기능(comments)에서 실제로 이 일이 생겼습니다. PR khghouse/loop-harness#20은 2026-12-16 08:00(KST)에 `24e9730`(QA 결정 기록)까지만 머지됐습니다. QA 최종 판정 `3b83770`과 완료 기록 `f4ca278`은 빠졌고, PM이 PR khghouse/loop-harness#21을 따로 열었습니다. `pr.md` "반영"이 막으려던 일(기준 브랜치와 기능 브랜치의 `progress.md`가 갈라짐)이 일어났고, PR 하나로 끝나야 할 기능에 PR이 둘 생겼습니다.

## 검토한 선택지

- 구현은 draft를 풀지 않고, PM이 완료 기록을 push하고 CI를 확인한 뒤 풉니다
- 지금처럼 구현이 풀고, 머지된 뒤 남은 커밋은 후속 PR로 올리는 절차를 `pr.md`에 더합니다
- 지금처럼 두고, 사용자가 PM의 머지 요청 전에는 머지하지 않습니다

## 결정

선택: "구현은 draft를 풀지 않고, PM이 완료 기록을 push하고 CI를 확인한 뒤 풉니다". 이유: draft PR은 머지할 수 없습니다(GitHub). 그래서 사람이 순서를 기억하지 않아도, PR이 끝나기 전에 머지되는 일을 GitHub가 막습니다. ruleset이 없어도 됩니다. 후속 PR 절차를 더하는 선택지는 이미 생긴 일을 수습할 뿐이고, PR 수도 줄지 않습니다.

- **구현 역할:** 코드 리뷰와 처리를 마치면 push하고 CI 통과를 확인합니다. draft는 그대로 둡니다. 완료 보고에는 지금처럼 커밋 해시, PR URL, CI 결과를 적습니다.
- **PM:** "반영" 단계에서 완료 기록을 push하고 CI 통과를 확인한 뒤 `gh pr ready`로 draft를 풀고 사용자에게 머지를 요청합니다.
- **세팅 작업:** 구현 역할이 완료 기록을 push하고 CI를 확인한 뒤 draft를 풀고 머지를 요청합니다. 이전 `pr.md`에는 이 단계에 draft 해제가 없었습니다.
- **바꾸지 않는 것:** 통합 검증의 기록 PR과 결함 수정 PR(ADR-0023)은 이미 머지 요청 직전에 draft를 풉니다.

바꾸는 문서: `harness/integration/pr.md` "리뷰 범위", "반영", "세팅 작업"

### ADR-0019, ADR-0020에서 바꾸는 것

- 바꿈: 구현 역할이 완료 보고 전에 draft를 풀던 것(ADR-0019 "구현 이후"의 "구현 역할은 draft를 풀기 전에 CI 통과를 봅니다")
- 유지: 그 밖의 흐름. 구현의 CI 확인, QA가 검증 전에 CI를 보는 것, 사용자가 머지하는 것

### 결과

- 좋은 점: 완료 기록이 빠진 머지를 GitHub가 막습니다. 기능마다 PR이 하나로 끝납니다.
- 좋은 점: PR 목록에서 draft가 풀린 PR은 "머지해도 되는 PR"이라는 뜻이 됩니다.
- 나쁜 점: PR이 QA 내내 draft로 보입니다. 리뷰 요청 알림은 draft를 풀 때 갑니다. 이 저장소는 사용자 혼자 보므로 손해가 작습니다.

### 확인 방법

- 다음 기능(post-manage)의 구현 완료 보고 뒤 `gh pr view <번호> --json isDraft`가 `true`인지 봅니다.
- 그 PR의 머지 커밋에 완료 기록 커밋이 들어 있는지 봅니다.

## 참고

- 근거 레퍼런스: [GitHub, About pull requests (draft)](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests#draft-pull-requests): draft PR은 머지할 수 없습니다
- 관련: ADR-0019, ADR-0020, ADR-0023, PR khghouse/loop-harness#20, #21
