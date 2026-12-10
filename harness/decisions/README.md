# ADR 작성 가이드

중요한 결정을 ADR(Architecture Decision Record)로 남기는 방법.
서식은 MADR 4.0을 따르고, 신뢰도(`confidence`) 필드를 더했습니다.

## 언제 쓰는가

- 구조, 품질 속성(성능·보안·가용성 등), 의존성, 인터페이스에 영향을 주는 결정
- 되돌리기 어렵거나 비용이 큰 결정
- 여러 선택지를 비교해서 고른 결정

코드 한 곳의 구현 방식처럼 작은 결정은 쓰지 않습니다.

## 어디에 쓰는가

| 결정의 성격 | 위치 |
|---|---|
| 하네스 자체에 대한 결정 (구조, 규칙, 서식) | `harness/decisions/` |
| 프로젝트를 진행하며 내린 기술·구현 결정 | `docs/decisions/` |
| 기획·요구사항에 대한 결정 (무엇을, 왜) | ADR이 아니라 프로젝트 스펙의 결정 사항(`<PREFIX>-D-NNN`) |

## 파일 이름과 번호

- 형식: `NNNN-title-with-dashes.md`. 예: `0001-use-agents-md-as-source.md`
- 번호는 로그(폴더)마다 0001부터 매깁니다. 한 번 쓴 번호는 재사용하지 않습니다.
- 제목 부분은 영문 소문자 kebab-case로 씁니다.
- 서식: `harness/decisions/template.md`

## 작성 절차

1. 해당 로그의 마지막 번호에 1을 더해 파일을 만듭니다. `template.md`를 복사합니다.
2. 맥락과 문제, 검토한 선택지, 결정, 결과를 채웁니다. 제외한 선택지도 반드시 적습니다.
3. 근거가 된 레퍼런스(공식 문서, 표준, 사례)를 참고에 링크합니다. 레퍼런스 없이 내린 판단이면 그렇다고 적습니다.
4. 상태를 `proposed`로 두고 사용자에게 확인을 받습니다.
5. 사용자가 확인하면 `accepted`로 바꾸고 `date`에 결정한 날을 적습니다.
6. `docs/decisions/`에 썼다면 인덱스(`docs/decisions/README.md`)에 행을 추가합니다.

## 상태와 변경 규칙

- 상태: `proposed`(검토 중), `accepted`(수락), `rejected`(기각), `deprecated`(더 이상 쓰지 않음), `superseded by ADR-NNNN`(다른 ADR로 대체됨)
- **수락된 ADR은 수정하지 않습니다.** 결정이 바뀌면 새 ADR을 쓰고, 기존 ADR은 상태만 `superseded by ADR-NNNN`으로 바꿉니다. 새 ADR의 참고에는 대체한 ADR을 적습니다.
- 오탈자 수정이나 링크 보완처럼 결정 내용이 바뀌지 않는 수정은 허용합니다.
- `date`는 마지막으로 수정한 날이 아니라 결정한 날입니다.

## 참조 규칙

- 두 로그의 번호가 겹치므로, 다른 문서에서 참조할 때는 로그를 함께 적습니다. 예: `harness ADR-0003`, `docs ADR-0012`
- 같은 로그 안에서는 `ADR-0003`으로 줄여 씁니다.

## 에이전트 규칙

- 구조나 규칙을 바꾸는 작업을 하기 전에 관련 ADR을 확인합니다.
- 수락된 ADR과 충돌하는 변경이 필요하면, 코드를 먼저 바꾸지 않습니다. 새 ADR을 `proposed`로 작성하고 사용자에게 확인을 받습니다.

## 인덱스 형식

`docs/decisions/README.md`는 아래 표를 유지합니다.

| 번호 | 제목 | 상태 | 날짜 |
|---|---|---|---|
| [0001](0001-title-with-dashes.md) | <제목> | accepted | 2026-11-26 |

## 근거

- [MADR](https://adr.github.io/madr/): 서식, 파일 이름, 상태값, `docs/decisions/` 위치
- [Michael Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions): 번호 재사용 금지, 대체된 기록 보존
- [AWS Prescriptive Guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html): 수락 후 불변, 작성 기준
- [Azure Well-Architected](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record): append-only 로그, 제외한 선택지와 신뢰도 기록
- [Martin Fowler](https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html): 대체 방식, 신뢰도 기록
- 두 로그로 나누는 구조와 참조 규칙은 레퍼런스가 아닌 이 하네스의 판단입니다.
