---
status: accepted
date: 2026-11-25
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 하네스는 harness/에, 프로젝트 산출물은 docs/에 둡니다

## 맥락과 문제

이 하네스는 폴더째 복사해서 새 프로젝트나 진행 중인 프로젝트에 적용할 수 있어야 합니다. 동시에 프로젝트를 진행하며 생기는 산출물(기획서, 스펙, 결정)은 계속 쌓입니다. 옮겨 갈 것과 프로젝트에 남을 것을 어떻게 나눌까요?

## 검토한 선택지

- `harness/`(하네스)와 `docs/`(산출물)로 나누고, 도구가 요구하는 진입 파일만 루트에 둡니다
- 하네스 관련 파일을 모두 `harness/` 한 폴더에 넣습니다
- 하네스와 산출물을 모두 `docs/`에 둡니다

## 결정

선택: "`harness/`와 `docs/`로 나누고, 진입 파일만 루트에 둡니다". 이유: 에이전트 도구는 정해진 위치(루트의 AGENTS.md, CLAUDE.md, `.agents/`, `.claude/`)의 파일만 읽으므로 하네스를 한 폴더에 모두 넣을 수 없습니다. 나머지 가이드·템플릿·하네스 ADR은 `harness/`에 모아 옮기는 단위로 삼고, 프로젝트마다 다른 내용은 `docs/`에 둡니다.

```
<project>/
├── AGENTS.md, CLAUDE.md      # 진입 파일
├── .agents/  .claude/        # 도구가 읽는 위치
├── harness/                  # 이식 단위: 가이드, 템플릿, 하네스 ADR
└── docs/                     # 프로젝트 산출물: references, specs, decisions
```

### 결과

- 좋은 점: 하네스를 갱신할 때 `harness/`를 교체해도 프로젝트 산출물이 영향을 받지 않습니다.
- 좋은 점: 산출물이 저장소 안에 남아, 에이전트가 볼 수 있는 기록이 됩니다.
- 나쁜 점: 이식 단위가 `harness/` 한 폴더가 아니라 `harness/` + `.agents/` + 루트 진입 파일입니다.
- 나쁜 점: 진행 중인 프로젝트에 이미 `docs/`나 AGENTS.md가 있으면 병합이 필요합니다.
- 규칙: 프로젝트마다 다른 값은 `harness/` 안에 두지 않습니다.

## 참고

- 근거 레퍼런스:
  - OpenAI "Harness engineering"(2026-02-11): 저장소를 단일 기록 원천으로 삼고, 에이전트가 볼 수 없는 지식은 없는 것으로 취급 **[2차 요약으로만 확인]**
  - [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents): 진행 상태를 저장소 파일과 git으로 넘김
  - 각 도구의 지시·스킬 파일 위치: ADR-0002 참고
- 자체 판단: `harness/`·`docs/`라는 이름과 분리 기준
- 관련: ADR-0002
