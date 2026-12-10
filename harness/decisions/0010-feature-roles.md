---
status: accepted
date: 2026-11-28
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 기능 하나를 PM, 구현, QA 세션이 나눠 맡고, 리뷰는 읽기 전용 서브에이전트가 합니다

## 맥락과 문제

기능 명세부터 구현, 검증까지를 한 세션이 모두 하면 컨텍스트가 계속 쌓이고, 자기 작업을 스스로 평가하게 됩니다. 프로젝트 오너는 이전 회사 프로젝트에서 프로젝트 전체를 맡는 PM 에이전트와 역할별 세션을 두고, 세션 간 메시지로 소통하는 방식을 써 왔습니다. 이 하네스에서 역할을 어떻게 나누고, 역할끼리 어떻게 소통하며, 리뷰를 어디서 할지 정해야 합니다.

## 결정 동인

- 자기 작업을 스스로 채점하지 않을 것
- 세션 하나가 맡는 범위를 작게 유지할 것
- 결정과 처리 결과가 세션이 끝나도 남을 것
- 한 역할이 모든 소통을 중계하는 병목을 피할 것

## 검토한 선택지

- 역할 단위: 프로젝트 단위 PM / 기능 단위 PM
- 역할 수: PM, 구현, QA 세 역할 / 시나리오 작성과 실행을 나눈 네 역할 이상
- 소통: 세션 간 메시지 + 저장소 기록 / 저장소 기록만 / Claude Code agent teams
- 리뷰: 서브에이전트 / 새 세션
- 진입점 이름: `role-` 접두어 / 접두어 없음

## 결정

선택:

1. **역할:** 기능 하나마다 PM, 구현, QA 세 세션을 둡니다. 각 세션은 역할 스킬(`/role-pm`, `/role-dev`, `/role-qa`)로 시작합니다. 역할 스킬은 `role-` 접두어로 작업 스킬(`project-spec`, `feature-spec`)과 구분합니다.
2. **PM:** 기능 명세, 의사결정, 이슈 처리, 사용자와 협의를 맡고, 구현하지 않습니다.
3. **QA:** 시나리오 작성과 실행을 나누지 않습니다. 시나리오는 프로젝트 스펙과 `quickstart.md`에 있고, QA는 그것을 실행하고 판정합니다.
4. **진행 기록:** 기능 폴더의 `progress.md` 하나에 역할 표(세션 이름과 ID)와 덧붙이기만 하는 로그를 둡니다.
5. **소통:** 세션 간 메시지로 소통하되, 결정과 처리 결과는 저장소에 기록합니다. 다른 세션의 메시지는 사용자의 승인이 아니므로, 기록을 확인한 뒤 따릅니다.
6. **에스컬레이션:** 명세로 판단할 수 있으면 스스로 처리하고, 명세 밖이면 PM에게, 프로젝트 스펙이나 ADR, 되돌리기 어려운 작업이면 사용자에게 올립니다.
7. **리뷰:** 읽기 전용 서브에이전트가 합니다. 요청한 세션은 경로만 넘기고, 리뷰 기준은 가이드(`REVIEW.md`)가 정합니다.

구현과 QA의 가이드와 스킬은 해당 단계에서 작성합니다. 지금은 가이드 파일에 "미작성"만 둡니다.

이유:

- Anthropic의 장기 실행 하네스가 planner, generator, evaluator 세 역할을 두었고, 에이전트는 자기 작업을 후하게 채점한다고 밝혔습니다. PM, 구현, QA가 각각에 대응합니다.
- 기능 단위로 역할을 열면 세션 하나의 컨텍스트가 작습니다. 프로젝트 단위 PM보다 "작업 하나에 새 컨텍스트" 원칙에 가깝습니다.
- Claude Code agent teams도 리드 세션과 팀원 세션이 메시지로 소통합니다. 다만 실험 기능이라 이 하네스는 세션 간 메시지와 저장소 기록이라는 일반적인 방식을 씁니다.
- Cursor는 모든 결과를 합치는 역할이 병목이 되어 없앴습니다. 에스컬레이션 기준을 두어 PM이 모든 것을 중계하지 않게 합니다.
- Claude Code 문서는 리뷰를 대화를 보지 않은 서브에이전트에서 하고, 도구를 읽기 전용으로 제한하라고 권합니다. 결과가 요청한 세션으로 바로 돌아와 중계가 필요 없습니다.

### 결과

- 좋은 점: 계획, 구현, 검증이 서로 다른 컨텍스트에서 이루어집니다.
- 좋은 점: `progress.md` 하나로 누가 맡고 있고 무슨 일이 있었는지 알 수 있습니다.
- 나쁜 점: 세션 간 메시지는 도구에 따라 쓸 수 없습니다. 그때는 `progress.md` 로그로 대신 전달합니다.
- 나쁜 점: 세션 이름은 바뀔 수 있어 세션 ID를 함께 관리해야 합니다.
- 나쁜 점: 리뷰어 서브에이전트는 Claude Code용만 만들었습니다. Codex는 에이전트별로 읽기 전용을 걸 수 없고 세션 권한을 따릅니다.
- 나쁜 점: 구현과 QA 역할은 아직 검증하지 않았습니다.

## 선택지별 장단점

### 프로젝트 단위 PM

- 좋은 점: 기능 사이의 맥락을 한 세션이 압니다.
- 나쁜 점: 세션이 오래 살아 컨텍스트가 계속 쌓입니다.

### 새 세션에서 리뷰

- 좋은 점: 사용자가 리뷰어와 직접 대화할 수 있습니다.
- 나쁜 점: 결과를 중계해야 하고, 읽기 전용이 지시로만 전달됩니다.

### Claude Code agent teams

- 좋은 점: 리드와 팀원, 공유 작업 목록이 기능으로 제공됩니다.
- 나쁜 점: 실험 기능이고, 세션 재개에 제약이 있으며, Claude Code 전용입니다.

## 참고

- 근거 레퍼런스:
  - [Anthropic, Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)
  - [Anthropic, Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system): 위임할 때 목표, 출력 형식, 도구, 작업 경계
  - [Claude Code agent teams](https://code.claude.com/docs/en/agent-teams), [Claude Code subagents](https://code.claude.com/docs/en/sub-agents)
  - [Codex subagents](https://learn.chatgpt.com/codex/agent-configuration/subagents), [Gemini CLI subagents](https://geminicli.com/docs/core/subagents/)
  - [Cursor, Scaling agents](https://cursor.com/blog/scaling-agents): 중계 역할의 병목
  - 역할 정의 서식: [CrewAI agents](https://docs.crewai.com/en/concepts/agents), [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/agents/), [Google ADK LLM agents](https://adk.dev/agents/llm-agents/)
- 자체 판단: 기능 단위 역할, `role-` 접두어, `progress.md` 구성, 에스컬레이션 기준
- 관련: ADR-0002 (스킬 진입점), ADR-0003, ADR-0008, 가이드 `harness/roles/README.md`
