---
status: accepted
date: 2026-12-14
decision-makers: 프로젝트 오너
consulted: Claude (post-writing 회고, 제안)
confidence: medium
---

# 리뷰 뒤 바뀐 코드는 이유와 상관없이 바뀐 부분을 리뷰합니다

## 맥락과 문제

ADR-0017은 리뷰를 받은 뒤 "PM 결정이나 QA 결함으로" 바꾼 코드만 다시 리뷰받게 했습니다.
`post-writing`에서 코드 리뷰 1회차(`a452e3b..81ded93`)를 마친 뒤 PR CI가 실패했습니다(run 49278156001). 구현 역할은 E2E 테스트의 대기를 고쳤고(`5d8a460`), "테스트 대기만 바꿔 코드 리뷰는 다시 받지 않음"으로 판단해 리뷰 없이 완료를 보고했습니다. 이 경우는 ADR-0017의 조건에 들지 않아 규칙 위반은 아니었습니다.
그 커밋은 나중에 QA 결함 수정의 리뷰 범위(`81ded93..18be9a1`)에 우연히 들어가 리뷰를 받았습니다. 결함 수정이 없었다면 리뷰를 받지 않은 테스트 변경이 머지됐을 것입니다.
테스트를 고치는 것은 코드 리뷰의 T 분류(지우거나 건너뛰거나 약하게 바꾼 단언)가 보는 대상입니다. "대기만 바꿨다"는 판단을 작성자 혼자 내리면 리뷰가 확인할 부분이 빠집니다.

## 검토한 선택지

- 리뷰 뒤 바뀐 코드는 이유와 상관없이 리뷰합니다(리뷰 지적 반영은 제외)
- ADR-0017의 조건에 "CI 실패 수정"만 더합니다
- 지금처럼 둡니다(PM 결정과 QA 결함만)

## 결정

선택: "리뷰 뒤 바뀐 코드는 이유와 상관없이 리뷰합니다". 이유: 리뷰 뒤 코드가 바뀌는 이유는 PM 결정, QA 결함, CI 실패 말고도 생길 수 있습니다. 이유를 나열하면 다음에 빠진 이유가 또 나옵니다. GitHub의 "마지막 push 승인"도 이유를 묻지 않고 승인 뒤의 push를 다시 승인받게 합니다.

- 구현 역할은 리뷰를 받은 뒤 코드(테스트 코드 포함)를 바꾸면, 완료 보고나 QA 재보고 전에 바뀐 부분을 리뷰받습니다. 범위는 마지막으로 리뷰받은 HEAD부터 새 HEAD까지입니다. 심각도와 재리뷰 규칙은 첫 리뷰와 같습니다.
- 리뷰 지적(MEDIUM, LOW)을 반영한 수정은 다시 리뷰받지 않습니다.
- 문서만 바꾼 커밋은 리뷰 대상이 아닙니다.
- 리뷰받은 범위는 `progress.md` 로그에 커밋 해시로 남겨 다음 리뷰의 시작점으로 씁니다.

QA 재검증 범위는 ADR-0017과 같습니다.

- QA는 결함 수정 보고를 받으면 실패했던 케이스를 모두 다시 실행하고(확인 테스트), 이전 검증 커밋과 새 커밋의 diff로 영향을 받는 케이스를 골라 다시 실행합니다(회귀 테스트). 공통 부분(레이아웃, `proxy.ts`, API 클라이언트, 마이그레이션, 계약)이 바뀌면 모든 케이스를 다시 실행합니다.
- 나머지 케이스는 이전 회차 결과를 쓰고, 결과 표에 그 결과를 얻은 회차와 커밋을 적습니다. 로그에 바뀐 파일, 다시 실행한 케이스, 이전 결과를 쓴 케이스를 남깁니다.
- 자동화된 회귀(`scripts/check.sh`)는 구현 역할이 보고한 exit 0으로 확인합니다.

### 결과

- 좋은 점: 리뷰를 받지 않은 코드가 머지되지 않습니다. 조건을 해석할 여지가 줄어듭니다.
- 좋은 점: PR 방식에서 "리뷰 뒤 PR에 올라온 코드 커밋은 모두 리뷰받는다"로 단순해집니다.
- 나쁜 점: CI 실패 수정처럼 작은 변경에도 리뷰 서브에이전트를 한 번 더 부릅니다. post-writing 기준으로 1회 늘어납니다.

### 확인 방법

- 다음 기능의 `progress.md`에서, 마지막 리뷰 범위의 끝 커밋부터 완료 보고 커밋까지 코드를 바꾼 커밋이 모두 리뷰 범위에 들어 있는지 봅니다.

## 선택지별 장단점

### ADR-0017의 조건에 "CI 실패 수정"만 더합니다

- 좋은 점: 바뀌는 범위가 가장 작습니다.
- 나쁜 점: 이유를 나열하는 방식이 그대로라, 목록에 없는 이유(예: 구현 역할이 스스로 찾은 버그 수정)가 다시 빠집니다.

### 지금처럼 둡니다

- 좋은 점: 리뷰 횟수가 늘지 않습니다.
- 나쁜 점: 이번처럼 테스트 변경이 리뷰 없이 머지될 수 있습니다.

## 참고

- [GitHub, About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches): 승인 뒤의 push는 이유와 상관없이 다시 승인받음(Require approval of the most recent reviewable push)
- [Google eng-practices, Speed of Code Reviews](https://google.github.io/eng-practices/review/reviewer/speed.html): LGTM with comments, 작은 지적은 작성자를 믿고 다시 리뷰하지 않음
- [ISTQB CTFL Syllabus v4.0.1](https://www.istqb.org/wp-content/uploads/2024/11/ISTQB_CTFL_Syllabus_v4.0.1.pdf) 2.2.3절(p.30): 확인 테스트와 회귀 테스트, 영향 분석으로 회귀 범위를 정함
- 이 하네스의 판단: 리뷰 지적(MEDIUM, LOW)을 반영한 수정과 문서만 바꾼 커밋을 리뷰에서 빼는 기준
- 근거 실행: `post-writing`의 코드 리뷰 1, 2회차와 CI 실패 수정 (`docs/specs/community-board/post-writing/progress.md`)
- 대체: ADR-0017
- 관련: ADR-0016(리뷰 시점), ADR-0020(리뷰 범위 base), 가이드 `harness/roles/dev.md`, `harness/roles/qa.md`, `harness/roles/code-review.md`
