---
status: accepted
date: 2026-12-29
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 보안 검사로 gosec과 govulncheck, npm audit을 더합니다

## 맥락과 문제

보안은 코드 리뷰의 보안 관점과 QA의 권한 확인, 401과 403 테스트가 봅니다. 취약한 코드 패턴과 취약한 의존성을 기계로 확인하는 단계는 없습니다.

AI 보안 리뷰만으로는 통과를 증거로 쓰기 어렵습니다. Semgrep의 2025년 실측에서 Claude Code의 취약점 지적은 86%가 오탐이었고, 같은 검사를 세 번 하면 3건, 6건, 11건으로 결과가 달랐습니다. 보안 도구를 파는 회사가 당시 모델(Sonnet 4)로 잰 값이라 지금과 다를 수 있습니다.

## 결정 동인

- 판정이 exit code로 나올 것
- 새로 들이는 도구가 적을 것
- 코드가 그대로인데 외부 사정으로 `scripts/check.sh`가 실패하지 않을 것

## 검토한 선택지

- 코드 검사: golangci-lint의 gosec / Semgrep / CodeQL / AI 리뷰만
- 의존성 검사: govulncheck와 `npm audit` / Dependabot 알림만
- 의존성 검사 위치: `scripts/check.sh` / 의존성이 바뀐 PR의 별도 CI job / 모든 PR

## 결정

선택:

- **gosec:** golangci-lint에서 켭니다. 테스트 파일은 뺍니다. 가짜 비밀번호와 쿠키를 비밀값으로 잡기 때문입니다.
- **nolintlint:** 린트를 끄는 주석에 린터 이름과 이유를 적게 합니다. 이유 없이 검사를 끄는 것을 막습니다.
- **forbidigo 규칙:** 애플리케이션 코드에서 pgx로 SQL을 직접 실행하면 실패합니다. gosec은 `database/sql`만 알아서 pgx로 이어 붙인 SQL을 잡지 못합니다. docs ADR-0007의 규칙을 린트로 옮긴 것이기도 합니다.
- **govulncheck와 `npm audit`:** `scripts/check-deps.sh`로 실행합니다. CI는 의존성 파일이 바뀐 PR에서만 돌립니다(`.github/workflows/dependencies.yml`). `npm audit`은 high 이상에서 실패합니다.

이유:

- gosec은 이미 쓰는 golangci-lint에 들어 있어 의존성이 늘지 않습니다.
- govulncheck는 Go 팀의 도구이고, 우리 코드가 실제로 부르는 취약점에서만 실패합니다. 표준 라이브러리도 봅니다.
- 의존성 검사는 외부 취약점 DB에 물어봅니다. 새 취약점이 공개되거나 네트워크가 끊기면 관계없는 작업이 막히므로 `scripts/check.sh`와 나눕니다.

### 결과

- 좋은 점: 처음 돌려서 실제 문제 두 가지를 찾았습니다. 요청 경로의 줄바꿈으로 가짜 로그 줄을 만들 수 있었고, Go 1.27.1 표준 라이브러리에 우리 코드가 거치는 취약점이 10건 있었습니다. 로그를 고치고 Go를 1.27.5로 올렸습니다.
- 나쁜 점: 권한 결함은 잡지 못합니다. 작성자 확인을 지워도 gosec은 통과했고, 403 테스트가 잡았습니다. 권한은 계속 테스트로 확인합니다.
- 나쁜 점: 프론트엔드 코드의 보안 정적 분석은 없습니다.
- 나쁜 점: 바뀌지 않은 의존성에 새로 공개된 취약점은 이 검사가 찾지 못합니다. GitHub의 Dependabot 알림이 필요하고, 이 설정은 사용자가 켭니다.
- 나쁜 점: govulncheck는 서버 코드만 봅니다. `backend/tools.mod`의 개발 도구는 보지 않습니다.

### 확인 방법

결함을 일부러 넣어 아래처럼 실패하는 것을 확인했습니다(2026-12-29).

| 넣은 결함 | 잡은 검사 |
|---|---|
| 요청 경로를 그대로 로그에 씀 | gosec G706, `TestErrorLog_EscapesNewline` |
| 예측 가능한 난수 | gosec G404 |
| 보안 속성이 없는 쿠키 | gosec G124 |
| pgx로 SQL을 이어 붙여 실행 | forbidigo |
| 이유 없는 `//nolint` | nolintlint |
| Go 1.27.1 | govulncheck |
| 취약한 npm 패키지(`lodash@4.17.15`) | `npm audit` |
| 게시글 수정의 작성자 확인을 지움 | 린트는 통과, `TestUpdatePost_Forbidden` 등 테스트 3개가 실패 |

## 참고

- 근거 레퍼런스:
  - [OWASP, Secure Coding with AI Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secure_Coding_with_AI_Cheat_Sheet.html): 의존성이 바뀌면 취약점 검사를 하고 CI를 실패시킴
  - [Semgrep, Finding vulnerabilities in modern web apps using Claude Code and OpenAI Codex](https://semgrep.dev/blog/2025/finding-vulnerabilities-in-modern-web-apps-using-claude-code-and-openai-codex/): AI 리뷰의 오탐과 결과 편차
  - [govulncheck](https://pkg.go.dev/golang.org/x/vuln/cmd/govulncheck): 호출 그래프로 실제로 부르는 취약점을 구분
- 자체 판단: `npm audit`의 기준을 high로 둔 것, 의존성 검사를 `scripts/check.sh`와 나눈 것
- 관련: docs ADR-0005, docs ADR-0007
