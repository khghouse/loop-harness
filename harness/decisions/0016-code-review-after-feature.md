---
status: accepted
date: 2026-12-06
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 재검토, 제안)
confidence: medium
---

# 코드 리뷰는 기능 구현이 끝난 뒤 한 번 받습니다

## 맥락과 문제

ADR-0012는 시나리오 체크포인트마다 커밋한 뒤 코드 리뷰를 받게 했습니다.
첫 기능 `post-reading`(시나리오 2개)에서 리뷰가 두 번 돌았고, 구현, 커밋, 리뷰, 수정 커밋이 시나리오마다 반복되어 흐름이 어색했습니다.
첫 리뷰는 E2E의 CSS 선택자 문제(LOW)를 잡아 다음 시나리오로 번지는 것을 막았지만, 효과는 그 정도였습니다.

## 검토한 선택지

- 기능 구현이 끝난 뒤 한 번 리뷰합니다
- 시나리오 체크포인트마다 리뷰합니다 (ADR-0012)

## 결정

선택: "기능 구현이 끝난 뒤 한 번 리뷰합니다".

- 구현 역할은 마무리 단계까지 모든 작업을 마친 뒤, 완료 보고 전에 기능 전체의 커밋 범위(첫 커밋 바로 앞부터 HEAD까지)로 리뷰를 받습니다.
- 체크포인트에서는 완료 정의 확인과 커밋만 합니다. 기계 검사는 그대로 체크포인트마다 합니다.
- 이 ADR은 ADR-0012의 리뷰 시점만 대체합니다. 커밋 뒤 리뷰, 확실한 것만 보고, 심각도, 재리뷰 규칙은 그대로입니다.
- `post-reading`은 이미 체크포인트마다 리뷰를 받았으므로 다시 받지 않습니다. 다음 기능부터 적용합니다.

### 결과

- 좋은 점: 구현, 코드 리뷰, QA의 단계가 분명해집니다. PR 단위 리뷰와 같은 흐름입니다.
- 좋은 점: 리뷰 횟수가 시나리오 수와 무관하게 한 번으로 줄어듭니다.
- 나쁜 점: 잘못된 방식이 다음 시나리오로 번진 뒤에 한 번에 고칩니다.
- 나쁜 점: 리뷰할 범위가 커집니다. 기능을 작게 나누는 규칙(기능 명세 가이드 "기능 단위")으로 줄입니다.

### 확인 방법

- 다음 기능에서 리뷰 발견 사항 중 여러 시나리오에 같은 문제가 반복된 것이 있는지 봅니다. 자주 나오면 시점을 다시 검토합니다.

## 선택지별 장단점

### 시나리오 체크포인트마다 리뷰합니다

- 좋은 점: 문제가 다음 시나리오로 번지기 전에 잡습니다. 리뷰 범위가 작습니다.
- 나쁜 점: 리뷰가 구현 흐름 중간에 끼어들고, 시나리오 수만큼 비용이 듭니다.

## 참고

- [Claude 공식 code-review 플러그인](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/plugins/code-review/commands/code-review.md), [Codex code review in GitHub](https://learn.chatgpt.com/docs/third-party/github): PR 단위로 한 번 리뷰
- [Anthropic, Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps): 단계마다 하던 평가를 마지막 1회로 줄인 V2
- [Google eng-practices](https://google.github.io/eng-practices/review/reviewer/standard.html): 변경 단위로 리뷰하되 변경을 작게
- 근거 실행: `post-reading`의 코드 리뷰 2회 (`docs/specs/community-board/post-reading/progress.md`)
- 관련: ADR-0012(리뷰 시점을 이 ADR이 대체), 가이드 `harness/roles/dev.md`, `harness/roles/code-review.md`
