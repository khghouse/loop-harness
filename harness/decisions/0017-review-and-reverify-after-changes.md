---
status: superseded by ADR-0021
date: 2026-12-11
decision-makers: 프로젝트 오너
consulted: Claude (member-auth 회고, 레퍼런스 조사, 제안)
confidence: medium
---

# 리뷰 뒤 바뀐 코드는 바뀐 부분만 리뷰하고, QA 재검증은 영향 분석으로 범위를 정합니다

## 맥락과 문제

`member-auth`에서 코드 리뷰는 기능 구현이 끝난 뒤 한 번(`5fb4f96..939f0d2`) 돌았습니다(ADR-0016).
그 뒤 PM 결정으로 바꾼 코드(`ccf7ffd`, T028)와 QA 결함 수정(`9ac25da`, QC-013)은 코드 리뷰 없이 QA 재검증만 거쳤습니다. 리뷰 뒤 코드 변경을 다루는 규칙이 없었기 때문입니다.
QA 2회차는 실패했던 케이스와 로그인 폼이 영향을 주는 케이스만 다시 실행하고, 나머지는 1회차 결과를 썼습니다. 합리적인 판단이었지만 규칙에 없었고, 범위를 고른 근거도 남지 않았습니다.
정할 것은 두 가지였습니다. 리뷰 뒤 바뀐 코드를 어떻게 리뷰할지, 그리고 결함 수정 뒤 QA가 어디까지 다시 검증할지입니다.

## 검토한 선택지

리뷰 뒤 코드 변경:
- 바뀐 부분만 리뷰합니다(마지막으로 리뷰받은 HEAD부터 새 HEAD까지)
- 기능 전체를 처음부터 다시 리뷰합니다
- 다시 리뷰하지 않고 QA 재검증에 맡깁니다(지금까지의 방식)

QA 재검증 범위:
- 실패했던 케이스와 영향 분석으로 고른 케이스를 다시 실행합니다
- 모든 케이스를 다시 실행합니다
- 실패했던 케이스만 다시 실행합니다

## 결정

선택: "바뀐 부분만 리뷰합니다"와 "실패했던 케이스와 영향 분석으로 고른 케이스를 다시 실행합니다".

- 구현 역할은 리뷰를 받은 뒤 PM 결정이나 QA 결함으로 코드를 바꾸면, 완료 보고나 QA 재보고 전에 바뀐 부분을 리뷰받습니다. 심각도와 재리뷰 규칙은 첫 리뷰와 같습니다.
- 리뷰 지적(MEDIUM, LOW)을 반영한 수정은 다시 리뷰받지 않습니다.
- 리뷰받은 범위는 `progress.md` 로그에 커밋 해시로 남겨 다음 리뷰의 시작점으로 씁니다.
- QA는 결함 수정 보고를 받으면 실패했던 케이스를 모두 다시 실행하고(확인 테스트), 이전 검증 커밋과 새 커밋의 diff로 영향을 받는 케이스를 골라 다시 실행합니다(회귀 테스트). 공통 부분(레이아웃, `proxy.ts`, API 클라이언트, 마이그레이션, 계약)이 바뀌면 모든 케이스를 다시 실행합니다.
- 나머지 케이스는 이전 회차 결과를 쓰고, 결과 표에 그 결과를 얻은 회차와 커밋을 적습니다. 로그에 바뀐 파일, 다시 실행한 케이스, 이전 결과를 쓴 케이스를 남깁니다.
- 자동화된 회귀(`scripts/check.sh`)는 구현 역할이 보고한 exit 0으로 확인합니다.

### 결과

- 좋은 점: 리뷰를 받지 않은 코드가 남지 않습니다. 리뷰 범위가 작아 비용이 적습니다(member-auth 기준 4개 파일, 33줄).
- 좋은 점: QA가 다시 실행할 범위를 고른 근거가 로그에 남아, 놓친 회귀를 추적할 수 있습니다.
- 좋은 점: PR 흐름을 도입해도 "PR에 새로 올라온 커밋을 리뷰한다"로 그대로 이어집니다.
- 나쁜 점: 결함 수정마다 리뷰 서브에이전트를 한 번 더 부릅니다.
- 나쁜 점: 영향 분석이 틀리면 회귀를 놓칠 수 있습니다. 공통 부분 목록과 자동화된 E2E로 줄입니다.

### 확인 방법

- 다음 기능의 `progress.md`에서 리뷰 뒤 코드 커밋마다 리뷰 기록이 있는지 봅니다.
- QA 재검증 로그에 영향 분석 근거(바뀐 파일, 다시 실행한 케이스)가 있는지 봅니다.

## 선택지별 장단점

### 기능 전체를 처음부터 다시 리뷰합니다

- 좋은 점: 가장 안전합니다(GitHub의 "Dismiss stale approvals").
- 나쁜 점: 작은 수정에도 기능 전체를 다시 읽어 비용이 크고, 이미 처리한 지적이 다시 나옵니다.

### 다시 리뷰하지 않고 QA 재검증에 맡깁니다

- 좋은 점: 흐름이 빠릅니다.
- 나쁜 점: QA는 동작만 봅니다. 규칙 위반, 보안, 코드 품질은 아무도 보지 않습니다.

### 모든 케이스를 다시 실행합니다

- 좋은 점: 회귀를 놓치지 않습니다.
- 나쁜 점: 수동 케이스가 30개를 넘어 결함 하나마다 비용이 큽니다. 회귀는 자동화된 E2E가 이미 넓게 봅니다.

### 실패했던 케이스만 다시 실행합니다

- 좋은 점: 가장 빠릅니다.
- 나쁜 점: 수정이 다른 곳을 망가뜨린 것을 잡지 못합니다.

## 참고

- [Google eng-practices, Speed of Code Reviews](https://google.github.io/eng-practices/review/reviewer/speed.html): LGTM with comments, 작은 지적은 작성자를 믿고 다시 리뷰하지 않음
- [Software Engineering at Google, Ch.9 Code Review](https://abseil.io/resources/swe-book/html/ch09.html): 사실상 모든 변경을 커밋 전에 리뷰함
- [GitHub, About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches): 새 커밋이면 승인 취소(Dismiss stale approvals)와 마지막 push만 승인받는 절충(Require approval of the most recent reviewable push)
- [ISTQB CTFL Syllabus v4.0.1](https://www.istqb.org/wp-content/uploads/2024/11/ISTQB_CTFL_Syllabus_v4.0.1.pdf) 2.2.3절(p.30): 확인 테스트와 회귀 테스트, 영향 분석으로 회귀 범위를 정함, 회귀는 자동화해 CI에 넣음
- 이 하네스의 판단: 리뷰 지적(MEDIUM, LOW)을 반영한 수정은 다시 리뷰하지 않는 기준, 공통 부분이 바뀌면 모두 다시 실행하는 것과 그 목록
- 근거 실행: `member-auth`의 코드 리뷰와 QA 1, 2회차 (`docs/specs/community-board/member-auth/progress.md`)
- 관련: ADR-0016(리뷰 시점), 가이드 `harness/roles/dev.md`, `harness/roles/code-review.md`, `harness/roles/qa.md`
