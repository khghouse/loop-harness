---
status: accepted
date: 2026-11-27
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# API 계약을 OpenAPI 3.1로 먼저 쓰고, 양쪽 코드를 생성합니다

## 맥락과 문제

백엔드와 프론트엔드는 서로 다른 세션이나 작업이 나눠 만들 수 있습니다. 둘이 주고받는 요청과 응답의 형태를 어떻게 맞추고, 어긋남을 어떻게 잡을지 정해야 합니다.

## 결정 동인

- 구현 전에 계약을 리뷰하고 확정할 수 있을 것
- 백엔드와 프론트엔드가 계약과 어긋나면 기계가 잡을 것
- 반복 코드는 에이전트가 아니라 생성기가 만들 것

## 검토한 선택지

- design-first: OpenAPI 계약을 먼저 쓰고 코드를 생성합니다
- code-first: Go 코드에서 OpenAPI 문서를 만듭니다 (예: huma, swaggo)
- 계약 없이 양쪽이 각자 맞춥니다

## 결정

선택: "design-first".

- 계약은 OpenAPI 3.1로, 리소스 하나에 파일 하나로 씁니다. 위치는 `docs/specs/<project>/contracts/<resource>.yaml` (harness ADR-0009).
- 백엔드: oapi-codegen v2.8 이상으로 표준 `net/http`용 서버 인터페이스와 타입을 생성합니다. 도구는 `go tool`로 등록하고 `go generate`로 실행합니다.
- 프론트엔드: openapi-typescript로 타입을 생성하고, openapi-fetch로 호출합니다.
- 생성된 코드는 고치지 않습니다. 생성된 코드는 커밋하고, 검증 단계에서 다시 생성했을 때 변경이 없는지 확인합니다.

이유:

- OpenAPI Initiative는 계약이 구현과 독립된 기준이 되는 design-first를 권장합니다.
- 계약이 먼저 있으면 백엔드와 프론트엔드를 동시에 만들 수 있고, 생성된 타입 때문에 어긋나면 컴파일 단계에서 드러납니다.
- Spec Kit도 계약(`contracts/`)을 설계 단계에서 만들고 작업을 그 뒤에 만듭니다.

### 결과

- 좋은 점: 요청·응답 타입과 클라이언트 코드를 에이전트가 직접 쓰지 않습니다.
- 좋은 점: 계약이 목업이자 최종 문서 역할을 합니다.
- 나쁜 점: oapi-codegen의 OpenAPI 3.1 지원은 v2.8.0에서 시작된 초기 단계입니다. 3.1 고유 기능에서 생성이 실패하면 그 기능을 피하거나 도구를 다시 검토합니다.
- 나쁜 점: 생성된 타입은 구조만 맞춥니다. 글자 수 같은 값 규칙은 테스트로 검증해야 합니다.

## 선택지별 장단점

### code-first

- 좋은 점: 혼자 순서대로 만들 때 단순합니다. Spring의 springdoc과 비슷합니다.
- 나쁜 점: 백엔드를 만들기 전에는 계약이 없어 프론트엔드가 기다려야 합니다. 설계 단계에서 계약을 리뷰할 수 없습니다.

## 참고

- 근거 레퍼런스:
  - [OpenAPI best practices](https://learn.openapis.org/best-practices): design-first 권장, 정보 중복 금지
  - [oapi-codegen releases](https://github.com/oapi-codegen/oapi-codegen/releases): v2.8.0의 OpenAPI 3.1 초기 지원
  - [openapi-fetch](https://www.npmjs.com/package/openapi-fetch), [openapi-typescript](https://www.npmjs.com/openapi-typescript): OpenAPI 3.0, 3.1 지원
  - [Spec Kit plan 명령](https://raw.githubusercontent.com/github/spec-kit/main/templates/commands/plan.md): 설계 단계의 contracts
- 확인하지 못한 것: oapi-codegen 설정 키와 생성 결과의 정확한 형태. 첫 기능을 구현할 때 확인합니다.
- 관련: docs ADR-0001, harness ADR-0008, harness ADR-0009
