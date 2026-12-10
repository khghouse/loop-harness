---
name: project-spec
description: 기획서 원본(PDF 등)으로 프로젝트 스펙을 처음 작성하거나, 기획서의 새 버전으로 스펙을 갱신하거나, 스펙과 기획서가 어긋날 때 사용합니다. docs/references/product/의 기획서를 읽고 docs/specs/<project>/spec.md를 만들거나 고칩니다.
---

# 프로젝트 스펙 작성

`harness/specs/project/README.md`를 읽고, 그 문서의 작성 절차와 규칙을 그대로 따릅니다.

- 서식: `harness/specs/project/template.md`
- 기획서 원본: `docs/references/product/`. 호출할 때 대상 기획서의 경로를 인자로 받습니다. 경로가 없으면 README 작성 절차 1단계대로 사용자에게 묻습니다.
- 결과물: `docs/specs/<project>/spec.md`, 인덱스 `docs/specs/README.md`

이 파일은 진입점일 뿐입니다. 규칙의 원본은 README이고, 이 파일에 규칙을 옮겨 적지 않습니다.
