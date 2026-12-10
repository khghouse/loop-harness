---
status: accepted
date: 2026-11-27
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 기능 명세는 Spec Kit plan과 tasks 서식을 따르고, quickstart와 필수 테스트를 둡니다

## 맥락과 문제

ADR-0006에서 기능 명세의 단위와 폴더 구조(`docs/specs/<project>/<feature>/`의 `plan.md`, `data-model.md`, `contracts/`, `tasks.md`)를 정했습니다. 각 파일의 서식과 작성 규칙을 정해야 합니다.

Spec Kit은 기능마다 `spec.md`를 두지만, 이 하네스는 그 위에 프로젝트 스펙 계층이 있습니다(ADR-0005, ADR-0006). 그래서 Spec Kit의 서식을 그대로 쓸 수 없는 부분이 있습니다.

## 결정 동인

- 표준에 가까운 서식
- 요구사항의 원본을 프로젝트 스펙 하나로 유지
- 루프의 완료 판정을 테스트의 exit code로 하는 원칙

## 검토한 선택지

- Spec Kit 서식을 그대로 씁니다 (`research.md`, `quickstart.md` 포함, 테스트는 선택)
- Spec Kit 서식을 이 하네스의 구조에 맞게 고쳐 씁니다
- Kiro의 `design.md`, `tasks.md` 구성을 씁니다

## 결정

선택: "Spec Kit 서식을 이 하네스의 구조에 맞게 고쳐 씁니다". 이유: Spec Kit은 plan과 tasks 템플릿, 명령 원문을 확인할 수 있고 작업 형식과 단계가 구체적입니다. Kiro는 tasks.md의 형식을 원문에서 확인하지 못했습니다.

Spec Kit에서 그대로 가져온 것:

- `plan.md`: 기술 맥락 9개 항목, 복잡도 기록 표
- `data-model.md`: 엔티티, 필드, 관계, 검증 규칙, 상태 전이. 필드 제약의 원본은 이 파일이고 작업에서는 `Entity.field`로 가리킵니다
- `contracts/`: 외부 인터페이스가 있을 때만 둡니다
- `quickstart.md`: 직접 실행하는 검증 시나리오. 데이터 모델과 계약은 링크만 합니다
- `tasks.md`: `- [ ] T001 [P] [Story] 설명과 파일 경로` 형식, 준비 → 기반 → 시나리오별 → 마무리 단계, 체크포인트

Spec Kit과 다르게 정한 것:

| 항목 | Spec Kit | 이 하네스 | 이유 |
|---|---|---|---|
| 기능의 `spec.md` | 기능 폴더마다 둡니다 | 두지 않습니다. 상위의 프로젝트 스펙을 ID로 가리킵니다 | 요구사항을 두 곳에 두지 않기 위해 (ADR-0006) |
| `research.md` | 결정, 근거, 대안을 기록 | 두지 않습니다. `docs/decisions/` ADR로 남깁니다 | 같은 형식의 기록이 이미 있습니다 (ADR-0001) |
| Constitution Check | constitution 파일과 대조 | AGENTS.md와 수락된 ADR로 대조하는 "규칙 점검" | constitution 파일이 없습니다 |
| 테스트 | 요청이 있을 때만 | **필수**. 시나리오마다 구현보다 먼저 작성하고 실패를 확인합니다 | 완료 판정을 테스트의 exit code로 하는 원칙 |
| `contracts/` 형식 | 프로젝트에 맞게 | OpenAPI 3.1, 리소스 하나에 파일 하나 | ADR-0006의 리소스 단위 API 명세 |
| 시나리오 라벨 | `US1` | `<PREFIX>-US-N` | 프로젝트 스펙의 ID 체계 (ADR-0005) |

ADR-0006의 파일 목록에 `quickstart.md`를 더합니다. ADR-0006을 대체하지는 않습니다.

추가한 규칙:

- `plan.md` 머리말에 다루는 시나리오와 요구사항 ID를 적습니다.
- `plan.md`에 관련 화면(프로젝트 스펙의 `assets/` 이미지 링크)과 관련 결정(docs ADR 링크) 섹션을 둡니다.
- `data-model.md`의 필드 표에 근거 요구사항 ID 열을 둡니다.
- 요구사항이 부족하면 기능 명세에 새로 만들지 않고 멈춥니다. 요구사항은 프로젝트 스펙에서 고칩니다.

서식과 가이드는 `harness/specs/feature/`.

### 결과

- 좋은 점: 요구사항, 필드 제약, 기술 결정의 원본이 각각 한 곳입니다.
- 좋은 점: 시나리오마다 테스트와 체크포인트가 있어 루프 한 번에 시나리오 하나를 끝내고 검증할 수 있습니다.
- 나쁜 점: 테스트 필수는 작은 변경에도 테스트 작업을 요구합니다.
- 나쁜 점: 실제 기능에 적용해 검증하지 않았습니다. 프로젝트 스펙(ADR-0007)처럼 적용하며 보강이 필요할 수 있습니다.

### 확인 방법

- 샘플 프로젝트의 첫 기능 명세를 작성하고, 완료 전 점검을 모두 통과하는지 확인합니다.

## 선택지별 장단점

### Spec Kit 서식을 그대로 씁니다

- 좋은 점: 원문과 일치합니다.
- 나쁜 점: 기능 `spec.md`와 프로젝트 스펙에 요구사항이 중복됩니다. `research.md`와 ADR의 역할이 겹칩니다.

### Kiro 구성

- 좋은 점: 파일 수가 적습니다 (requirements, design, tasks).
- 나쁜 점: tasks.md 형식을 원문에서 확인하지 못했습니다.

## 참고

- 근거 레퍼런스:
  - [Spec Kit plan-template](https://raw.githubusercontent.com/github/spec-kit/main/templates/plan-template.md)
  - [Spec Kit tasks-template](https://raw.githubusercontent.com/github/spec-kit/main/templates/tasks-template.md)
  - [Spec Kit plan 명령](https://raw.githubusercontent.com/github/spec-kit/main/templates/commands/plan.md)
  - [Spec Kit tasks 명령](https://raw.githubusercontent.com/github/spec-kit/main/templates/commands/tasks.md)
  - [Kiro feature specs](https://kiro.dev/docs/specs/feature-specs/)
  - [Anthropic, Claude Code best practices](https://code.claude.com/docs/en/best-practices): 에이전트에게 실행할 검증 수단을 줍니다
- 관련: ADR-0001, ADR-0005, ADR-0006, 가이드 `harness/specs/feature/README.md`
