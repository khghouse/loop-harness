---
status: accepted
date: 2026-11-26
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 세부 명세는 기능 단위로 쓰고, 프로젝트 폴더 아래에 중첩해 둡니다

## 맥락과 문제

프로젝트 스펙의 기능을 세부 명세로 옮길 때 단위를 정해야 합니다. 프론트엔드와 백엔드가 함께 있는 모노레포에서는 페이지 단위, 백엔드 API 프로젝트에서는 API 단위가 떠오릅니다. 또 프로젝트 스펙과 세부 명세가 쌓였을 때 어떤 세부 명세가 어떤 프로젝트에 속하는지 알 수 있는 폴더 구조가 필요합니다.

## 검토한 선택지

- 명세 단위: 기능(사용자 시나리오 묶음) / 페이지 / API
- 폴더 구조:
  - 형제 폴더: `docs/project-spec/`, `docs/feature-spec/`
  - 종류별 분리: `docs/specs/project/`, `docs/specs/feature/`
  - 프로젝트별 중첩: `docs/specs/<project>/spec.md`, `docs/specs/<project>/<feature>/`

## 결정

선택:

1. **단위:** 기능. 페이지와 API는 명세를 나누는 단위가 아니라 기능 명세 안의 산출물입니다. 한 페이지에 목록 조회와 검색이 있으면, 한 기능 명세 안의 시나리오 두 개(P1 조회, P2 검색)로 둡니다.
2. **구조:** 프로젝트별 중첩.

```
docs/specs/
├── README.md                # 인덱스: 프로젝트, ID 접두어, 상태, 출처
└── <project>/
    ├── spec.md              # 프로젝트 스펙
    ├── assets/
    └── <feature>/           # 기능 명세
        ├── plan.md          # 기술 맥락, 관련 화면, 구조
        ├── data-model.md
        ├── contracts/       # API 계약 (OpenAPI, 리소스 단위)
        └── tasks.md         # 시나리오별 작업
harness/specs/
├── project/                 # 프로젝트 스펙 서식·가이드
└── feature/                 # 기능 명세 서식·가이드 (미작성)
```

3. **이름:** 폴더와 파일 이름은 영문 kebab-case로 쓰고, 접두어나 번호를 붙이지 않습니다.

이유:

- Spec Kit과 Kiro 모두 명세 하나가 기능 하나입니다. Spec Kit은 기능 폴더 안에 `plan.md`, `data-model.md`, `contracts/`, `tasks.md`를 두고, 작업을 계층이 아니라 사용자 시나리오별로 묶습니다.
- 페이지만, API만 나누는 것은 수평 분할이라 INVEST의 독립성과 가치 기준을 통과하지 못합니다.
- 중첩 구조에서는 에이전트가 항상 `../spec.md`로 상위 스펙을 찾고, 기능 이름이 프로젝트 안에서만 겹치지 않으면 됩니다. 프로젝트 하나를 폴더 하나로 보관·정리할 수 있습니다.
- 최상위 이름 `specs/`는 Spec Kit, Kiro, Huntley가 함께 쓰는 관례입니다.

### 결과

- 좋은 점: 경로만 보고 기능의 소속을 알 수 있습니다.
- 좋은 점: 모노레포든 API 프로젝트든 같은 단위를 씁니다. 모노레포는 `plan.md`에 프론트엔드·백엔드가 함께 들어가고, API 프로젝트는 `contracts/`가 중심이 됩니다.
- 나쁜 점: 여러 프로젝트에 걸친 기능은 주인 프로젝트를 정하고 다른 쪽에서 링크해야 합니다.
- 나쁜 점: 기능을 다른 프로젝트로 옮기거나 프로젝트 이름을 바꾸면 경로 링크가 깨집니다.
- 나쁜 점: 경로가 한 단계 깊습니다.

## 참고

- 근거 레퍼런스:
  - [Spec Kit plan-template](https://raw.githubusercontent.com/github/spec-kit/main/templates/plan-template.md), [tasks-template](https://raw.githubusercontent.com/github/spec-kit/main/templates/tasks-template.md), [spec-driven.md](https://raw.githubusercontent.com/github/spec-kit/main/spec-driven.md)
  - [Kiro feature specs](https://kiro.dev/docs/specs/feature-specs/)
  - [Visual Paradigm: vertical vs horizontal slice](https://www.visual-paradigm.com/scrum/user-story-splitting-vertical-slice-vs-horizontal-slice)
  - [OpenAPI best practices](https://learn.openapis.org/best-practices), [LoopBack design-first](https://loopback.io/doc/en/lb4/Defining-the-API-using-design-first-approach.html): 리소스 단위 API 명세, 중복 금지
- 자체 판단: 프로젝트별 중첩 구조, 관련 화면을 `plan.md`에 두는 것, 검색을 별도 기능으로 떼는 기준
- 관련: ADR-0004, ADR-0005
