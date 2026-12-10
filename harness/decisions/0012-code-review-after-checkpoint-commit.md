---
status: accepted
date: 2026-11-28
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 코드 리뷰는 체크포인트 커밋 뒤에 받고, 확실한 것만 보고합니다

## 맥락과 문제

구현 역할(`harness/roles/dev.md`)은 시나리오 체크포인트마다 코드 리뷰를 받기로 했지만 리뷰 가이드가 없었습니다.
정할 것은 두 가지였습니다. 리뷰를 커밋 전과 후 중 언제 받을지, 그리고 무엇을 어떤 심각도로 보고할지입니다.
기능 명세 리뷰에서는 지적의 범위와 심각도가 부풀어 리뷰가 끝나지 않았습니다(ADR-0011).

## 검토한 선택지

- 커밋한 뒤 커밋 범위를 리뷰합니다
- 커밋하기 전에 작업 트리를 리뷰합니다
- 코드 리뷰 없이 테스트와 린트만으로 판정합니다

## 결정

선택: "커밋한 뒤 커밋 범위를 리뷰합니다".

- 구현 역할은 체크포인트에서 커밋한 뒤, 직전 체크포인트 커밋부터 HEAD까지를 리뷰어 서브에이전트에게 넘깁니다. 수정은 새 커밋으로 합니다.
- 리뷰어는 테스트를 실행하지 않습니다. 기계 검사는 구현 역할이 증거와 함께 끝낸 것으로 보고, 리뷰어는 명세 일치, 버그, 보안, 규칙, 테스트 품질을 봅니다.
- 코드 위치와 근거(요구사항, 계약, 규칙)를 댈 수 있는 것만 보고합니다. 기존 문제, 린터가 잡는 것, 개인 취향, 확인하지 못한 추측은 보고하지 않습니다.
- 테스트를 약하게 바꿔 통과시키거나 빈 구현을 완료로 표시한 것은 CRITICAL입니다.
- 심각도 등급과 재리뷰 종료 조건은 기능 명세 리뷰와 같습니다.
- 프로젝트 세팅에는 코드 리뷰를 하지 않습니다.

### 결과

- 좋은 점: 커밋 범위가 고정되어 새로 만든 파일도 diff에 잡히고, 재리뷰 범위가 분명합니다.
- 좋은 점: 명세 리뷰와 같은 방식으로 리뷰 결과를 처리합니다.
- 나쁜 점: 로컬 커밋 이력에 리뷰 수정 커밋이 늘어납니다.
- 나쁜 점: 리뷰어가 diff를 보려면 Bash가 필요합니다. 지금은 git 읽기 명령만 쓰라는 지시로만 막습니다.

### 확인 방법

- `post-reading` 구현의 체크포인트에서 리뷰 회차와 발견 사항의 성격을 기록하고, 기능 명세 리뷰와 비교합니다.
- 서브에이전트의 `tools`에 Bash 명령 단위 제한을 걸 수 있는지 확인합니다.

## 선택지별 장단점

### 커밋하기 전에 작업 트리를 리뷰합니다

- 좋은 점: 커밋 이력이 깔끔합니다.
- 나쁜 점: 추적하지 않는 새 파일이 `git diff`에 나오지 않습니다. 리뷰 중에 작업 트리가 바뀌면 리뷰 대상이 흔들립니다.

### 테스트와 린트만으로 판정합니다

- 좋은 점: 비용이 들지 않습니다.
- 나쁜 점: 에이전트는 자기 작업을 후하게 평가하고, 테스트를 약하게 바꾸는 것을 기계 검사로는 잡지 못합니다.

## 참고

- [Claude 공식 code-review 플러그인](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/plugins/code-review/commands/code-review.md): 커밋된 변경을 리뷰, 확신이 높은 것만 보고, 보고하지 않는 목록
- [Codex code review in GitHub](https://learn.chatgpt.com/docs/third-party/github): P0, P1만 보고
- [Google eng-practices](https://google.github.io/eng-practices/review/reviewer/looking-for.html): 테스트가 깨진 코드에서 실제로 실패하는지
- [Anthropic, Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps): 자기 평가는 믿을 수 없습니다
- 자체 판단: 커밋 뒤 리뷰, 관점 코드, MEDIUM과 LOW 상한, 세팅 제외
- 관련: ADR-0010, ADR-0011, 가이드 `harness/roles/code-review.md`, `harness/roles/dev.md`
