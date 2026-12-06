---
status: accepted
date: 2026-12-06
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 재검토, 제안)
confidence: medium
---

# 코드 리뷰는 기능 구현이 끝난 뒤 한 번 받는다

## 맥락과 문제

ADR-0012는 시나리오 체크포인트마다 커밋한 뒤 코드 리뷰를 받게 했다.
첫 기능 `post-reading`(시나리오 2개)에서 리뷰가 두 번 돌았고, 구현, 커밋, 리뷰, 수정 커밋이 시나리오마다 반복되어 흐름이 어색했다.
첫 리뷰는 E2E의 CSS 선택자 문제(LOW)를 잡아 다음 시나리오로 번지는 것을 막았지만, 효과는 그 정도였다.

## 검토한 선택지

- 기능 구현이 끝난 뒤 한 번 리뷰한다
- 시나리오 체크포인트마다 리뷰한다 (ADR-0012)

## 결정

선택: "기능 구현이 끝난 뒤 한 번 리뷰한다".

- 구현 역할은 마무리 단계까지 모든 작업을 마친 뒤, 완료 보고 전에 기능 전체의 커밋 범위(첫 커밋 바로 앞부터 HEAD까지)로 리뷰를 받는다.
- 체크포인트에서는 완료 정의 확인과 커밋만 한다. 기계 검사는 그대로 체크포인트마다 한다.
- 이 ADR은 ADR-0012의 리뷰 시점만 대체한다. 커밋 뒤 리뷰, 확실한 것만 보고, 심각도, 재리뷰 규칙은 그대로다.
- `post-reading`은 이미 체크포인트마다 리뷰를 받았으므로 다시 받지 않는다. 다음 기능부터 적용한다.

### 결과

- 좋은 점: 구현, 코드 리뷰, QA의 단계가 분명해진다. PR 단위 리뷰와 같은 흐름이다.
- 좋은 점: 리뷰 횟수가 시나리오 수와 무관하게 한 번으로 줄어든다.
- 나쁜 점: 잘못된 방식이 다음 시나리오로 번진 뒤에 한 번에 고친다.
- 나쁜 점: 리뷰할 범위가 커진다. 기능을 작게 나누는 규칙(기능 명세 가이드 "기능 단위")으로 줄인다.

### 확인 방법

- 다음 기능에서 리뷰 발견 사항 중 여러 시나리오에 같은 문제가 반복된 것이 있는지 본다. 자주 나오면 시점을 다시 검토한다.

## 선택지별 장단점

### 시나리오 체크포인트마다 리뷰한다

- 좋은 점: 문제가 다음 시나리오로 번지기 전에 잡는다. 리뷰 범위가 작다.
- 나쁜 점: 리뷰가 구현 흐름 중간에 끼어들고, 시나리오 수만큼 비용이 든다.

## 참고

- [Claude 공식 code-review 플러그인](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/plugins/code-review/commands/code-review.md), [Codex code review in GitHub](https://learn.chatgpt.com/docs/third-party/github): PR 단위로 한 번 리뷰
- [Anthropic, Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps): 단계마다 하던 평가를 마지막 1회로 줄인 V2
- [Google eng-practices](https://google.github.io/eng-practices/review/reviewer/standard.html): 변경 단위로 리뷰하되 변경을 작게
- 근거 실행: `post-reading`의 코드 리뷰 2회 (`docs/specs/community-board/post-reading/progress.md`)
- 관련: ADR-0012(리뷰 시점을 이 ADR이 대체), 가이드 `harness/roles/dev.md`, `harness/roles/code-review.md`
