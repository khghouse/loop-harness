---
name: feature-spec
description: 확정된 프로젝트 스펙의 사용자 시나리오를 묶어 기능 명세(plan, data-model, quickstart, tasks와 API 계약)를 작성하거나 갱신할 때 사용합니다. docs/specs/<project>/spec.md를 읽고 docs/specs/<project>/<feature>/를 만들거나 고칩니다.
---

# 기능 명세 작성

`harness/specs/feature/README.md`를 읽고, 그 문서의 작성 절차와 규칙을 그대로 따릅니다.

- 서식: `harness/specs/feature/`
- 입력: 프로젝트 스펙 경로와 다룰 시나리오 ID를 인자로 받습니다. 기능 이름(kebab-case)은 선택입니다. 예: `docs/specs/<project>/spec.md <PREFIX>-US-1 <PREFIX>-US-2 <feature>`
- 인자가 없거나 부족하면 README 작성 절차 1단계대로 사용자에게 묻습니다.
- 결과물: `docs/specs/<project>/<feature>/`, 프로젝트의 API 계약 `docs/specs/<project>/contracts/`

이 파일은 진입점일 뿐입니다. 규칙의 원본은 README이고, 이 파일에 규칙을 옮겨 적지 않습니다.
