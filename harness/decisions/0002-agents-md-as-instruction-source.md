---
status: accepted
date: 2026-11-25
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# AGENTS.md를 지시의 원본으로, 스킬은 .agents/skills에, 가이드는 harness/ README로 둡니다

## 맥락과 문제

이 하네스는 Claude Code, Codex, Gemini CLI, Cursor 등 어떤 코딩 에이전트에서도 같은 규칙으로 동작해야 합니다. 그런데 도구마다 읽는 지시 파일과 스킬 위치가 다릅니다. 지시, 스킬, 작성 가이드를 어디에 원본으로 두어야 모든 도구에 전달될까요?

## 결정 동인

- 도구 비종속: 특정 도구 전용 파일을 원본으로 두지 않습니다.
- 지금 바로 동작: hook·설치 스크립트는 보류 중이라, 별도 장치 없이 도구가 읽어야 합니다.
- 확실한 전달: 모델의 판단에 기대지 않고 지시가 전달되어야 합니다.

## 검토한 선택지

- 지시: AGENTS.md를 원본으로 / CLAUDE.md를 원본으로 하고 심볼릭 링크
- 스킬: `.agents/skills/`를 원본으로 / `harness/skills/`를 원본으로
- 작성 가이드: `harness/` 안의 README로 / Agent Skill(`SKILL.md`)로

## 결정

선택:

1. **지시:** AGENTS.md를 원본으로 둡니다. CLAUDE.md에는 `@AGENTS.md` 한 줄만 둡니다.
2. **스킬:** 원본은 `.agents/skills/`에 둡니다. `.claude/skills`는 `../.agents/skills`를 가리키는 심볼릭 링크로 둡니다.
3. **작성 가이드:** 스킬이 아니라 `harness/` 안의 README로 둡니다. AGENTS.md에서 경로를 안내합니다.

이유:

- AGENTS.md는 Agentic AI Foundation(Linux Foundation)이 관리하는 공식 표준이고, Codex·Cursor·Copilot·Gemini CLI 등이 읽습니다. Claude Code는 기본 설정에서 CLAUDE.md가 없을 때만 AGENTS.md를 읽으므로, CLAUDE.md가 import로 연결해야 합니다.
- `.agents/skills/`는 Codex·Gemini CLI·Copilot이 기본으로 읽는 위치입니다. `harness/skills/`는 어떤 도구도 읽지 않아, 스크립트 없이는 동작하지 않습니다.
- 스킬은 모델이 요청과 description을 비교해 불러오므로 호출이 보장되지 않습니다. README는 모든 에이전트가 읽을 수 있고, AGENTS.md 안내로 전달하면 도구와 무관하게 동작합니다.

### 결과

- 좋은 점: 지시와 스킬의 원본이 각각 한 곳이고, 모든 주요 도구가 읽습니다.
- 나쁜 점: 심볼릭 링크는 Windows에서 깨질 수 있습니다. Windows 사용자가 생기면 복사 방식으로 바꿔야 합니다.
- 나쁜 점: AGENTS.md 표준에 import 문법이 없어, 가이드는 "읽으라"는 안내로만 연결됩니다. 반드시 지킬 규칙은 AGENTS.md 본문에 둬야 합니다.
- 나쁜 점: Codex는 AGENTS.md 체인 합계 32 KiB에서 읽기를 멈추므로 AGENTS.md를 짧은 지도로 유지해야 합니다.

### 확인 방법

- CLAUDE.md가 `@AGENTS.md` 외의 지시를 담고 있지 않은지 확인합니다.
- `.claude/skills`가 `.agents/skills`를 가리키는지 확인합니다.

## 참고

- 근거 레퍼런스:
  - [agents.md](https://agents.md): AGENTS.md 표준, 채택 도구
  - [Claude Code memory](https://code.claude.com/docs/en/memory): AGENTS.md 로드 조건, `@` import
  - [Codex AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md): 32 KiB 상한
  - [agentskills.io](https://agentskills.io/specification): 스킬 형식
  - [Codex skills](https://learn.chatgpt.com/docs/build-skills), [Gemini CLI skills](https://geminicli.com/docs/cli/skills/), [GitHub Copilot skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills): `.agents/skills` 지원
  - 하네스 템플릿 저장소의 `reports/에이전트 루프 하네스 업계 표준.md`: 표준 스택 장
- 확인하지 못한 것: Cursor의 `.agents/skills` 지원
- 관련: ADR-0003
