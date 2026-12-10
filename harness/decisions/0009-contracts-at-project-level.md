---
status: accepted
date: 2026-11-27
decision-makers: 프로젝트 오너
consulted: Claude (분석, 제안)
confidence: medium
---

# API 계약은 기능 폴더가 아니라 프로젝트 폴더에 둡니다

## 맥락과 문제

ADR-0006과 ADR-0008은 API 계약을 기능 폴더마다 `docs/specs/<project>/<feature>/contracts/<resource>.yaml`로 두게 했습니다.

그런데 리소스 하나를 여러 기능이 함께 다룹니다. 예를 들어 커뮤니티 게시판에서 `post-reading`(목록, 상세)과 `post-writing`(작성)은 둘 다 `posts` 리소스를 씁니다. 그러면 `posts.yaml`이 두 기능 폴더에 나뉘어 생깁니다.

한편 코드 생성(docs ADR-0004)은 API 전체에 대해 하나의 계약이 필요합니다. 계약이 여러 곳에 나뉘면 합치는 단계가 필요하고, 같은 스키마가 중복되거나 어긋날 수 있습니다.

## 검토한 선택지

- 프로젝트 폴더에 둡니다: `docs/specs/<project>/contracts/<resource>.yaml`
- 기능 폴더에 두고, 생성 전에 하나로 합칩니다
- 리소스를 처음 만든 기능이 소유하고, 다른 기능은 링크합니다

## 결정

선택: "프로젝트 폴더에 둡니다". 이유: 리소스는 기능보다 프로젝트에 속합니다. 계약이 리소스마다 한 곳에 있으면 중복이 없고, 코드 생성 입력도 정해집니다. OpenAPI 권장 사항(정보를 여러 곳에 중복하지 않습니다)과도 맞습니다.

- 위치: `docs/specs/<project>/contracts/<resource>.yaml`
- 기능 명세는 계약 파일을 만들지 않고, 프로젝트의 계약 파일에 필요한 경로를 추가하거나 고칩니다.
- 기능 명세의 `plan.md`에는 이 기능이 추가하거나 고친 경로(operation)를 적습니다.

이 결정은 ADR-0006과 ADR-0008 중 계약 위치에 관한 부분만 대체합니다. 두 ADR의 나머지 결정은 유지됩니다.

### 결과

- 좋은 점: 리소스마다 계약이 한 곳에 있어 중복과 어긋남이 없습니다.
- 좋은 점: 코드 생성 입력이 `contracts/` 폴더 하나로 정해집니다.
- 나쁜 점: 한 계약 파일을 여러 기능이 고치므로, 기능을 병렬로 작업하면 같은 파일에서 충돌할 수 있습니다.
- 나쁜 점: ADR 가이드에는 일부만 대체하는 방법이 없어, 이 ADR에 대체 범위를 적었습니다. ADR-0006과 ADR-0008의 상태는 바꾸지 않습니다.

## 참고

- 근거 레퍼런스:
  - [OpenAPI best practices](https://learn.openapis.org/best-practices): 정보를 여러 곳에 중복하지 않습니다
  - [LoopBack design-first](https://loopback.io/doc/en/lb4/Defining-the-API-using-design-first-approach.html): 리소스 단위 조각을 하나의 문서로 합침
- 자체 판단: 프로젝트 폴더에 두는 위치, 기능 명세에서 operation을 기록하는 방식
- 관련: ADR-0006, ADR-0008, docs ADR-0004, 가이드 `harness/specs/feature/README.md`
