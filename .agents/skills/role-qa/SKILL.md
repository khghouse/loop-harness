---
name: role-qa
description: 새 세션에서 QA 역할을 맡을 때 사용합니다. 기능 폴더나 통합 검증 폴더 경로를 받아 역할 가이드를 읽고, progress.md의 역할 표에 이 세션을 등록한 뒤 QA 테스트 케이스를 쓰거나 실행 중인 앱을 검증합니다.
---

# 역할 시작: QA

`harness/roles/README.md`와 `harness/roles/qa.md`를 읽고, 그 역할과 규칙을 그대로 따릅니다.

- 입력: 기능 폴더(`docs/specs/<project>/<feature>`)나 통합 검증 폴더(`docs/specs/<project>/qa`) 경로를 인자로 받습니다.
- 인자가 없으면 사용자에게 묻습니다. 에이전트가 대상을 고르지 않습니다.

이 파일은 진입점일 뿐입니다. 규칙의 원본은 역할 가이드이고, 이 파일에 규칙을 옮겨 적지 않습니다.
