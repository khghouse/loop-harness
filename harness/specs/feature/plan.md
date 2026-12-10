# 구현 계획: <기능 이름>

- 프로젝트 스펙: ../spec.md
- 다루는 시나리오: <PREFIX>-US-N, <PREFIX>-US-N
- 관련 요구사항: <PREFIX>-FR-NNN, <PREFIX>-NFR-NNN
- 상태: 초안 | 확정
- 최종 갱신: <YYYY-MM-DD>

## 1. 요약

<이 기능이 무엇을 하고, 어떤 방식으로 만드는지 씁니다. 두세 문장.>

## 2. 관련 화면

- [<화면 이름>](../assets/pNN-<내용>.png)

## 3. 기술 맥락

<!-- 모르는 값은 [NEEDS CLARIFICATION: <질문>]으로 둡니다. -->

- 언어/버전:
- 주요 의존성:
- 저장소:
- 테스트:
- 대상 플랫폼:
- 프로젝트 유형:
- 성능 목표:
- 제약:
- 규모/범위:

## 4. 규칙 점검

<!-- 설계 전에 한 번, 설계 후에 한 번 확인합니다. 대상은 AGENTS.md와 수락된 ADR(harness/decisions, docs/decisions). -->

| 규칙 | 설계 전 | 설계 후 |
|---|---|---|
| <AGENTS.md 규칙 또는 ADR 번호> | 통과 / 위반 | 통과 / 위반 |

## 5. 구조

### API 계약

<!-- 이 기능이 프로젝트 계약(../contracts/)에 추가하거나 고친 경로. 외부 인터페이스가 없으면 "없음". -->

| 계약 파일 | 메서드 | 경로 | 시나리오 |
|---|---|---|---|
| ../contracts/<resource>.yaml | GET | /<resource> | <PREFIX>-US-N |

### 이 기능의 문서

```
docs/specs/<project>/<feature>/
├── plan.md
├── data-model.md
├── quickstart.md
└── tasks.md
```

### 소스 코드

<!-- 이 기능이 만들거나 고치는 실제 경로만 적습니다. -->

```
<경로>
```

## 6. 관련 결정

<!-- 이 기능을 설계하며 내린 기술 결정 중 ADR 기준에 해당하는 것은 docs/decisions/에 쓰고 여기서 링크합니다. -->

- [docs ADR-NNNN](../../../decisions/NNNN-title.md)

## 7. 복잡도 기록

<!-- 규칙 점검에서 위반이 있을 때만 씁니다. -->

| 위반 | 필요한 이유 | 더 단순한 대안을 버린 이유 |
|---|---|---|
|  |  |  |
