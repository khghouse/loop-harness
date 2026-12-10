---
status: accepted
date: 2026-11-28
decision-makers: 프로젝트 오너
consulted: Claude (기능 명세 리뷰, 제안)
confidence: medium
---

# oapi-codegen 생성 코드가 쓰는 runtime 모듈을 런타임 의존성으로 허용합니다

## 맥락과 문제

docs ADR-0004는 oapi-codegen으로 표준 `net/http`용 서버 코드를 생성하기로 했습니다. 생성된 서버 코드는 경로·쿼리 파라미터를 바인딩할 때 `github.com/oapi-codegen/runtime`을 import합니다. 첫 기능(`docs/specs/community-board/post-reading`)의 `GET /posts?page=`, `GET /posts/{postId}`가 이 바인딩을 씁니다.

`docs/tech-stack.md`는 표에 없는 런타임 의존성을 추가하려면 먼저 ADR을 쓰라고 합니다. ADR-0004는 생성 결과의 정확한 형태를 "확인하지 못한 것"으로 남겼습니다.

## 결정 동인

- ADR-0004의 design-first와 코드 생성을 그대로 지킬 것
- 반복 코드(파라미터 파싱)를 에이전트가 직접 쓰지 않을 것
- 런타임 의존성을 최소로 둘 것

## 검토한 선택지

- `github.com/oapi-codegen/runtime`을 런타임 의존성으로 허용합니다
- 파라미터가 없는 모델 타입만 생성하고, 라우팅과 파라미터 파싱은 직접 씁니다
- 다른 생성기로 바꿉니다 (예: ogen)

## 결정

선택: "`github.com/oapi-codegen/runtime`을 런타임 의존성으로 허용합니다".

- 허용 범위는 oapi-codegen 생성 코드가 import하는 경우로 한정합니다. 손으로 쓴 코드에서 직접 쓰지 않습니다.
- 버전은 `backend/go.mod`에서 oapi-codegen 버전과 함께 관리합니다.

이유:

- oapi-codegen의 공식 저장소가 생성 코드의 공통 함수를 이 모듈로 분리해 두었습니다. 생성 코드를 쓰려면 사실상 필요합니다.
- 파라미터 파싱을 직접 쓰면 ADR-0004가 피하려던 반복 코드와 계약 어긋남이 다시 생깁니다.
- 생성기를 바꾸는 것은 ADR-0004를 대체하는 큰 결정이라, 의존성 하나를 피하려고 하기에는 비용이 큽니다.

### 결과

- 좋은 점: ADR-0004의 생성 방식을 그대로 씁니다.
- 나쁜 점: oapi-codegen 쪽 모듈 하나에 런타임에서 의존합니다. 이 모듈의 변경을 oapi-codegen 버전과 함께 따라가야 합니다.

### 확인 방법

- `backend/go.mod`의 직접 의존성 중 `docs/tech-stack.md`에 없는 것이 없습니다.
- `github.com/oapi-codegen/runtime`을 import하는 파일은 생성 코드(`*.gen.go`)뿐입니다.

## 선택지별 장단점

### 모델 타입만 생성

- 좋은 점: 런타임 의존성이 늘지 않습니다.
- 나쁜 점: 라우팅과 파라미터 파싱을 직접 써야 해, 계약과 구현이 어긋나도 컴파일 단계에서 잡히지 않습니다.

### 다른 생성기 (ogen)

- 좋은 점: 생성 코드가 외부 runtime 모듈 없이 동작하도록 설계되어 있다고 알려져 있습니다(확인하지 않음).
- 나쁜 점: ADR-0004를 대체해야 하고, ogen도 자체 런타임 의존성을 가집니다(확인하지 않음).

## 참고

- 근거 레퍼런스:
  - [oapi-codegen runtime](https://github.com/oapi-codegen/runtime): 생성 코드가 쓰는 공통 함수 모듈
  - [oapi-codegen README](https://github.com/oapi-codegen/oapi-codegen): 지원하는 모든 서버의 생성 코드가 이 모듈을 import한다고 적혀 있습니다 (2026-11-28 확인)
- 확인하지 못한 것: 이 저장소에서 실제로 생성한 코드의 import 목록. `post-reading` 구현의 T002(생성 코드)와 T022에서 확인합니다. 생성 코드가 이 모듈을 쓰지 않으면 이 ADR을 `rejected`로 바꿉니다.
- 출처: `docs/specs/community-board/post-reading` 기능 명세 리뷰 D1
- 관련: docs ADR-0004
