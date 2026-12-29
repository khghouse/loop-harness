---
status: accepted
date: 2026-12-29
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 측정, 제안)
confidence: medium
---

# 보안에 닿는 세팅 작업은 코드 리뷰를 받습니다

## 맥락과 문제

기능과 결함 수정은 코드 리뷰를 받지만, 세팅 작업은 받지 않습니다(ADR-0011, ADR-0012). 세팅은 실행해야 맞는지 알 수 있기 때문입니다. 그런데 보안 결함은 실행해도 드러나지 않습니다. 외부 PR의 코드를 쓰기 권한으로 실행하는 CI 워크플로도 정상으로 돌고 통과합니다. CI, 의존성, 인증 설정은 주로 세팅 작업에서 바뀌므로, 보안에 닿는 변경이 리뷰 없이 머지될 수 있습니다.

AI 보안 리뷰(Claude Code의 `/security-review`)를 더할지도 함께 정해야 했습니다. 그래서 커뮤니티 게시판의 복사본에 작은 변경 7개를 만들고, 그중 5개에 결함 7건을 넣어 비교했습니다(2026-12-29, Claude Code 2.1.353, 모델 `claude-opus-5-5`).

| | 코드 리뷰(`code-review.md`) | `/security-review` |
|---|---|---|
| 넣은 결함 7건 | 6건 보고, 1건은 "결정 필요(Q)" | 6건 보고, 1건은 제외 |
| 정상 변경 2개의 보안 오탐 | 2번 중 0번 | 6번 중 0번 |
| 실행 횟수 | 변경마다 1번, CI 변경만 3번 | 변경마다 3번 |
| 한 번 걸린 시간 | 46~89초(5번) | 14~137초(21번) |
| 한 번 비용(정가 환산) | 약 $0.50 | 약 $0.46 |

- 넣은 결함은 작성자 확인 누락, 저장형 XSS, 열린 리다이렉트, 로그인 없는 이메일 노출, 비밀번호 변경 뒤 다른 세션 유지, CI의 외부 코드 실행, CI의 명령 주입입니다.
- 결과가 갈린 것은 다른 세션이 유지되는 결함입니다. 코드 리뷰는 사용자가 정할 일로 올렸고, `/security-review`는 세 번 모두 신뢰도가 낮다며 뺐습니다.
- 코드 리뷰 9번 중 4번은 도는 동안 컴퓨터가 잠들어 시간에서 뺐습니다. 결과는 정상으로 나왔습니다.
- CI 결함 2건은 두 방법이 모두 세 번 중 세 번 찾았습니다.
- 린트와 단위 테스트는 앱 코드에 넣은 결함 5건을 모두 놓쳤습니다.

## 검토한 선택지

- 보안에 닿는 세팅 작업만 기존 코드 리뷰를 받습니다
- 보안에 닿는 PR마다 `/security-review`를 돌립니다
- 모든 세팅 작업이 코드 리뷰를 받습니다
- 바꾸지 않습니다

## 결정

선택: "보안에 닿는 세팅 작업만 기존 코드 리뷰를 받습니다". 이유: 이미 있는 리뷰가 같은 결함을 찾았으므로, 새 도구를 더하는 대신 리뷰가 없던 곳에 적용하면 됩니다.

- 인증, 권한, 외부 입력 처리, 비밀값, 의존성, CI 워크플로 중 하나라도 바꾼 세팅 작업은 완료 전에 코드 리뷰를 한 번 받습니다. 해당하는지 애매하면 받습니다.
- 나머지 세팅 작업은 지금처럼 실행 결과로만 판정합니다.
- 스택 킷에서 그대로 받은 파일은 리뷰하지 않습니다. 킷과 다르게 한 것만 봅니다.
- 세팅 계획 문서는 지금처럼 리뷰하지 않습니다.
- 기능과 결함 수정의 리뷰는 바꾸지 않습니다. `/security-review`는 규칙에 넣지 않습니다. 필요할 때 사용자가 직접 실행합니다.

이 결정은 ADR-0011과 ADR-0012 중 세팅에 코드 리뷰를 하지 않는다는 부분만 대체합니다. 두 ADR의 나머지 결정은 유지됩니다.

바꾸는 문서:

- `harness/roles/code-review.md` "세팅 작업의 리뷰"(새 절), "리뷰 이후", "근거"
- `harness/roles/dev.md` "코드 리뷰", `harness/roles/README.md` "역할"
- `harness/integration/README.md` "기본 방식", `harness/integration/pr.md` "세팅 작업"
- `harness/specs/setup/README.md` "규칙", "완료 정의"
- `.claude/agents/code-reviewer.md`의 설명

### 결과

- 좋은 점: 리뷰 없이 머지되던 CI, 의존성, 인증 설정 변경을 다른 컨텍스트가 한 번 봅니다.
- 좋은 점: 리뷰 도구와 기준이 하나로 유지됩니다.
- 나쁜 점: 해당하는 세팅 작업마다 리뷰 한 번이 더 듭니다.
- 나쁜 점: 보안에 닿는지는 구현 역할이 판단합니다. 기계로 검사하지 않습니다.
- 나쁜 점: 시험의 근거가 좁습니다. 결함은 제안한 쪽이 골라 넣었고, 변경이 작으며, 세팅에 해당하는 변경은 CI 하나였습니다. 의존성 변경은 시험하지 않았습니다.
- 나쁜 점: Codex는 `code-review.md` 대신 내장 `/review`를 씁니다. 같은 결함을 찾는지는 시험하지 않았습니다.

### 확인 방법

- 다음 세팅 작업에서 해당 여부를 판단해 리뷰를 받는지, 지적이 실제 결함인지 봅니다.
- 코드 리뷰를 통과한 보안 결함이 나중에 나오면 같은 변경에 `/security-review`를 돌려 보고, 찾으면 다시 검토합니다.

## 참고

- 근거 레퍼런스:
  - [Anthropic, How Anthropic secures its AI-native software development lifecycle](https://claude.com/blog/how-anthropic-secures-its-ai-native-software-development-lifecycle): 사내 개발 과정의 보안 검증 사례
  - [OWASP, Secure Coding with AI Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secure_Coding_with_AI_Cheat_Sheet.html): 에이전트가 쓴 보안 코드에는 독립된 검증이 필요함
  - [Semgrep, Finding vulnerabilities in modern web apps using Claude Code and OpenAI Codex](https://semgrep.dev/blog/2025/finding-vulnerabilities-in-modern-web-apps-using-claude-code-and-openai-codex/): 같은 검사를 반복하면 결과가 달라지고 오탐이 많았음. 보안 도구를 파는 회사가 당시 모델(Sonnet 4)로 잰 값입니다
  - [claude-code-security-review](https://github.com/anthropics/claude-code-security-review): PR마다 보안 리뷰를 돌리는 GitHub Action. API 키가 필요하고 프롬프트 인젝션에 대비되어 있지 않아 쓰지 않습니다
- 자체 판단: 리뷰를 받을 변경의 목록, 스택 킷에서 받은 파일의 제외, 애매하면 받는 것
- 관련: ADR-0011(세팅 분리), ADR-0012(커밋 범위 리뷰), ADR-0016(기능 뒤 코드 리뷰), ADR-0021(리뷰 뒤 바뀐 코드), ADR-0031(권한 거부 테스트)
