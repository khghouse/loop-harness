---
status: accepted
date: 2026-11-26
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: high
---

# 결정을 MADR 형식의 ADR로 두 로그에 기록합니다

## 맥락과 문제

하네스 구조, 규칙, 서식에 대한 결정이 대화 속에서만 이루어지고 있습니다. 대화 기록은 세션이 바뀌면 사라지고, 다른 에이전트나 다른 사람은 볼 수 없습니다. 왜 그렇게 정했는지, 어떤 대안을 버렸는지를 저장소에 남겨야 합니다.

또 하네스 자체에 대한 결정과, 하네스를 적용한 프로젝트에서 내리는 결정은 성격이 다릅니다. 하네스를 다른 프로젝트로 옮길 때 하네스 결정은 함께 가야 하고, 프로젝트 결정은 남아야 합니다.

## 검토한 선택지

- MADR 4.0 서식의 ADR
- Michael Nygard의 원래 ADR 서식 (제목, 맥락, 결정, 상태, 결과)
- `docs/decisions.md` 단일 파일에 결정을 누적
- 기록하지 않음

## 결정

선택: "MADR 4.0 서식의 ADR". 이유: 마크다운 서식이 완성된 형태로 공개된 표준이고, 기본 위치가 `docs/decisions/`라 이 하네스의 `docs/` 구조와 맞습니다. 검토한 선택지와 장단점을 남기는 섹션이 있어 버린 대안이 기록됩니다.

세부 규칙:

- 로그를 둘로 나눕니다. 하네스 결정은 `harness/decisions/`, 프로젝트의 기술·구현 결정은 `docs/decisions/`. 기획·요구사항 결정은 ADR이 아니라 프로젝트 스펙의 결정 사항(`D`)에 둡니다.
- 파일 이름은 `NNNN-title-with-dashes.md`. 번호는 로그마다 0001부터 매기고 재사용하지 않습니다.
- 수락된 ADR은 수정하지 않습니다. 결정이 바뀌면 새 ADR로 대체하고, 기존 ADR은 상태만 `superseded by ADR-NNNN`으로 바꿉니다.
- MADR 필드에 `confidence`를 더합니다.
- 서식과 가이드는 `harness/decisions/template.md`, `harness/decisions/README.md`.

### 결과

- 좋은 점: 결정의 이유와 버린 대안이 저장소에 남아, 세션·에이전트·사람이 바뀌어도 이어집니다.
- 좋은 점: 하네스를 옮길 때 하네스 결정이 함께 이동합니다.
- 나쁜 점: 두 로그의 번호가 겹치므로 다른 문서에서 참조할 때 `harness ADR-0003`처럼 로그를 함께 적어야 합니다.
- 나쁜 점: 수락 후 수정 금지 규칙 때문에, 작은 변경도 새 ADR이 필요합니다.

## 선택지별 장단점

### Nygard 서식

- 좋은 점: 가장 단순합니다.
- 나쁜 점: 검토한 선택지를 적는 자리가 없습니다.

### `docs/decisions.md` 단일 파일

- 좋은 점: 파일 하나라 찾기 쉽습니다.
- 나쁜 점: 결정마다 상태와 대체 관계를 관리하기 어렵고, 파일이 계속 커집니다.

## 참고

- 근거 레퍼런스:
  - [MADR](https://adr.github.io/madr/): 서식, 파일 이름, 상태값, `docs/decisions/` 위치, 카테고리별 번호
  - [Michael Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions): 번호 재사용 금지, 대체된 기록 보존
  - [adr-tools](https://github.com/npryce/adr-tools): 첫 ADR을 "ADR을 기록한다"는 결정으로 두는 관례
  - [AWS Prescriptive Guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html): 수락 후 불변
  - [Azure Well-Architected](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record): append-only, 신뢰도 기록
  - [Martin Fowler](https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html): 신뢰도 기록
- 자체 판단: 로그를 두 개로 나누는 구조와 참조 규칙
