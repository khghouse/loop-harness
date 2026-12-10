---
name: role-dev
description: 새 세션에서 구현 역할을 맡을 때 사용합니다. 기능 폴더나 세팅 폴더 경로를 받아 역할 가이드를 읽고, progress.md의 역할 표에 이 세션을 등록한 뒤 tasks.md의 작업을 하나씩 구현합니다.
---

# 역할 시작: 구현

`harness/roles/README.md`와 `harness/roles/dev.md`를 읽고, 그 역할과 규칙을 그대로 따릅니다.

- 입력: 기능 폴더(`docs/specs/<project>/<feature>`)나 세팅 폴더(`docs/specs/<project>/setup`) 경로를 인자로 받습니다.
- 인자가 없으면 사용자에게 묻습니다. 에이전트가 대상을 고르지 않습니다.

이 파일은 진입점일 뿐입니다. 규칙의 원본은 역할 가이드이고, 이 파일에 규칙을 옮겨 적지 않습니다.
