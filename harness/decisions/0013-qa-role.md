---
status: accepted
date: 2026-12-03
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# QA는 기능마다 새 세션 하나가 맡고, 실행 중인 앱을 Playwright CLI로 검증합니다

## 맥락과 문제

역할 체계(ADR-0010)는 QA를 "구현과 분리된 상태로 실행 중인 앱을 검증"하는 역할로만 정해 두었습니다.
기능 완료 정의에는 "QA가 통과를 보고했다"가 있지만, QA가 언제 무엇을 쓰고 어떻게 판정하는지, 어떤 도구로 브라우저를 다루는지가 없었습니다.
구현 역할은 이미 자동 테스트와 코드 리뷰를 거치므로, QA가 그와 겹치지 않고 무엇을 맡을지도 정해야 했습니다.

## 검토한 선택지

- 기능마다 QA 세션 하나가 테스트 케이스 작성, 검증, 재검증을 맡습니다
- 테스트 케이스 작성은 PM의 서브에이전트가, 검증은 QA 세션이 맡습니다
- QA를 따로 두지 않고 구현 역할의 E2E 테스트로 판정합니다

브라우저 도구는 Playwright MCP와 Playwright CLI를 비교했습니다.

## 결정

선택: "기능마다 QA 세션 하나가 테스트 케이스 작성, 검증, 재검증을 맡습니다".

- **시점:** 명세 확정 직후 테스트 케이스(`qa-cases.md`)를 쓰고, 구현이 완료를 보고하면 검증하고, 결함이 고쳐지면 재검증합니다. 기능 검증은 시나리오마다가 아니라 기능 단위로 한 번 합니다.
- **세션:** PM의 안내로 사용자가 `/role-qa <기능 폴더>`로 엽니다. 결함은 QA와 구현이 직접 주고받습니다.
- **판정:** 실행 결과로만 판정하고, 코드를 읽거나 구현의 테스트 결과를 증거로 쓰지 않습니다. 미확인은 통과가 아닙니다. 수용 시나리오, 계약, 역할별 권한과 다르면 차단 결함입니다.
- **결함 처리:** 구현 역할은 결함을 재현하는 테스트를 먼저 쓰고 고칩니다. 그래서 QA가 찾은 결함이 `scripts/check.sh`의 회귀 테스트로 쌓입니다. 같은 결함이 세 번 고쳐도 남으면 PM에게 올립니다.
- **통합 검증:** 같은 우선순위의 기능이 모두 끝날 때와 릴리스 전에 별도 QA 세션이 사용자 흐름도를 따라 검증하고, 완료한 기능의 수용 시나리오 케이스를 다시 실행합니다.
- **도구:** 프로젝트에 설치된 Playwright의 CLI(`npx playwright cli`)를 씁니다. Playwright MCP는 CLI로 할 수 없는 탐색이 생길 때 다시 검토합니다.

### 결과

- 좋은 점: 구현의 자기 평가와 분리된 판정을 얻습니다.
- 좋은 점: QA가 찾은 결함이 자동 회귀 테스트로 남습니다.
- 좋은 점: 브라우저 도구를 새로 설치하거나 도구마다 설정하지 않습니다.
- 나쁜 점: 기능마다 세션이 하나 더 생기고, 검증 비용이 듭니다.
- 나쁜 점: QA와 구현이 같은 DB와 포트를 써서, 구현이 작업 중일 때는 검증할 수 없습니다.
- 나쁜 점: 검증 증거(스크린샷)를 어디에 둘지 정하지 않았습니다.

### 확인 방법

- `post-reading`에서 QA를 실제로 돌리고, 구현의 E2E가 놓친 결함을 QA가 찾았는지 `progress.md`로 확인합니다. 찾은 것이 없으면 기능 QA의 비용 대비 효과를 다시 봅니다.
- Codex에서 `npx playwright cli`가 같은 방식으로 동작하는지 확인합니다.

## 선택지별 장단점

### 테스트 케이스 작성만 PM의 서브에이전트가 맡습니다

- 좋은 점: 세션을 하나 덜 엽니다.
- 나쁜 점: 케이스를 쓴 쪽과 실행하는 쪽의 컨텍스트가 갈라집니다. 서브에이전트는 다른 세션과 메시지를 주고받지 못해 결함 처리를 PM이 중계해야 합니다.

### 구현의 E2E로만 판정합니다

- 좋은 점: 비용이 들지 않습니다.
- 나쁜 점: 구현 역할이 자기 작업을 평가하게 됩니다. 테스트가 약하면 그대로 통과합니다.

### 브라우저 도구로 Playwright MCP를 씁니다

- 좋은 점: 상태를 오래 유지하는 탐색에 강합니다.
- 나쁜 점: 도구마다 설정 파일이 따로 필요하고, 예시가 `@latest`라 버전이 고정되지 않으며, 도구 스키마와 접근성 트리가 컨텍스트를 많이 씁니다.

## 참고

- [Anthropic, Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps): 분리된 평가자, sprint contract, 기본 상태의 QA는 문제를 넘기고 승인하기 쉬움, 평가자를 마지막 1회로 줄인 V2
- [Playwright Test Agents](https://playwright.dev/docs/test-agents): Markdown 케이스 형식
- [Playwright MCP](https://github.com/microsoft/playwright-mcp), [Playwright CLI](https://github.com/microsoft/playwright-cli): 코딩 에이전트에는 CLI 권장
- [Cursor, Scaling agents](https://cursor.com/blog/scaling-agents): 모든 것을 중계하는 역할은 병목
- 자체 판단: 기능마다 QA 세션 하나, 케이스 작성 시점, 차단 결함 기준, 결함을 재현 테스트로 남김, 통합 검증의 시점
- 관련: ADR-0010, ADR-0012, 가이드 `harness/roles/qa.md`, 서식 `harness/specs/feature/qa-cases.md`
