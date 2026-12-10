---
status: accepted
date: 2026-11-26
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: high
---

# 프로젝트 스펙은 Spec Kit 서식을 따르고, 사용자 시나리오를 기능 단위로 삼습니다

## 맥락과 문제

기획서에서 요구사항을 추출해 프로젝트의 개요, 목적, 요구사항, 일부 의사결정을 담는 프로젝트 스펙이 필요합니다. 업계에서는 PRD(Product Requirements Document)에 해당합니다. 어떤 서식을 쓰고, 기능 목록을 어떻게 표현하며, 요구사항을 어떻게 식별할지 정해야 합니다.

## 결정 동인

- 표준에 가까운 서식
- 에이전트가 범위를 넓히지 않도록 하는 비목표와, 완료를 판단할 수 있는 수용 기준
- 작업 계획·테스트·커밋에서 요구사항을 추적할 수 있는 ID

## 검토한 선택지

- GitHub Spec Kit `spec-template` 기반
- Kiro 방식 (기능 영역 제목 아래 EARS 요구사항을 묶음)
- 기능(F) 제목 아래 기능 요구사항(FR)을 묶는 자체 구조
- 일반 PRD 템플릿 (Atlassian 등)

## 결정

선택: "Spec Kit `spec-template` 기반". 이유: GitHub 공식 저장소에서 원문을 확인한 표준이고, Thoughtworks Radar와 국내 실무(카카오페이)에서 채택 근거가 있으며, 검토한 레퍼런스 중 ID 체계(`FR-001`, `SC-001`)를 가진 유일한 서식입니다.

서식:

- Spec Kit 섹션: 사용자 시나리오와 테스트(우선순위, 단독 테스트, Given/When/Then, 엣지 케이스), 기능 요구사항, 핵심 엔티티, 성공 기준, 가정
- 추가 섹션: 머리말(상태, ID 접두어, 출처), 개요, 범위·비목표, 비기능 요구사항, 결정 사항, 미결 사항, 변경 이력
- 기능 목록: 별도 목록을 두지 않습니다. 우선순위가 붙은 사용자 시나리오 하나가 기능 하나입니다. 기능 요구사항은 시나리오에 묶지 않고 한 목록으로 둡니다.
- ID: `<PREFIX>-<종류>-<번호>`. 종류는 `US`, `FR`, `NFR`, `SC`, `D`. 접두어는 스펙마다 정하고 인덱스에 등록합니다.
- 미결: `[NEEDS CLARIFICATION: <질문>]`은 스펙 하나에 최대 3개.
- 목적, 우선순위, 범위는 에이전트가 확정하지 않습니다.

서식과 가이드는 `harness/specs/project/template.md`, `harness/specs/project/README.md`.

### 결과

- 좋은 점: 사용자 시나리오가 단독으로 구현·검증할 수 있는 단위라, 루프 한 번에 한 항목을 처리하는 작업 단위가 됩니다.
- 좋은 점: ID로 요구사항을 작업 계획과 테스트까지 추적할 수 있습니다.
- 나쁜 점: Spec Kit은 기능 하나 단위의 서식이라, 도메인 단위 스펙에서는 시나리오가 많아질 수 있습니다.
- 나쁜 점: 섹션 이름을 한국어로 옮겨 Spec Kit 원문과 글자 그대로 일치하지 않습니다.

## 선택지별 장단점

### Kiro 방식

- 좋은 점: 기능별로 요구사항이 묶여 읽기 쉽습니다.
- 나쁜 점: ID가 없습니다. 개념 문서를 확인하지 못했습니다(404).

### F→FR 자체 구조

- 좋은 점: 기능 목록이 제목으로 드러납니다.
- 나쁜 점: 어떤 레퍼런스에도 그대로 있지 않은 구조입니다.

## 참고

- 근거 레퍼런스:
  - [Spec Kit spec-template](https://raw.githubusercontent.com/github/spec-kit/main/templates/spec-template.md)
  - [Kiro requirements-first](https://kiro.dev/docs/specs/feature-specs/requirements-first/): EARS 형식
  - [ClearSpec PRD template for AI coding agents](https://www.clearspec.dev/blog/prd-template-for-ai-coding-agents): 비목표와 수용 기준의 중요성
  - [Atlassian PRD template](https://www.atlassian.com/software/confluence/templates/product-requirements-document): 성공 지표, 비범위
  - [hackernoon: Stop asking AI to write the PRD](https://hackernoon.com/lang/ko/stop-asking-ai-to-write-the-prd): LLM이 쓴 PRD의 허구 위험
- 자체 판단: 추가 섹션, ID 접두어, `US`에 붙이는 ID
- 관련: ADR-0004, ADR-0006
