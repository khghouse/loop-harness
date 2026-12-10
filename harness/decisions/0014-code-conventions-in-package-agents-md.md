---
status: accepted
date: 2026-12-05
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 코드 컨벤션은 패키지마다 AGENTS.md에 두고, 공식 가이드에 없는 결정만 적습니다

## 맥락과 문제

첫 기능을 구현하기 전에 코드 컨벤션이 없었습니다. 첫 기능의 코드는 다음 기능들이 따라 하는 본보기가 되므로, 그때그때 정한 방식이 사실상 규칙으로 굳습니다.
코드 리뷰 가이드(ADR-0012)는 "스타일 가이드에 없는 개인 취향은 보고하지 않는다"고 정했지만, 기준이 될 스타일 가이드가 없었습니다.

## 검토한 선택지

- 패키지마다 `AGENTS.md`에 짧게 두고, 공식 가이드에 없는 결정만 적습니다
- `docs/conventions.md` 하나에 백엔드와 프론트엔드 규칙을 모두 적습니다
- 문서 없이 린터 설정만 둡니다

## 결정

선택: "패키지마다 `AGENTS.md`에 짧게 두고, 공식 가이드에 없는 결정만 적습니다".

- `backend/AGENTS.md`, `frontend/AGENTS.md`에 "기준"과 "역할", "규칙"을 둡니다. Claude Code용으로 같은 폴더의 `CLAUDE.md`가 `@AGENTS.md`를 가져옵니다.
- 기준 가이드: Go는 Google Go Style Guide와 Go Code Review Comments, 프론트엔드는 설치된 버전의 Next.js 문서와 `eslint-config-next`.
- 기준 가이드의 내용과 린터가 잡는 것은 적지 않습니다.
- 코드 리뷰는 이 규칙을 규칙 위반(D)의 근거로 인용합니다.
- 린터는 지금 설정(golangci-lint standard와 gofmt, eslint-config-next)을 유지하고, 코드 리뷰에서 같은 지적이 두 번 나오면 규칙이나 린터 설정으로 더합니다.
- 작성 방법은 `harness/conventions/README.md`에 둡니다.

### 결과

- 좋은 점: 편집하는 파일에 가장 가까운 규칙을 Codex와 Claude Code가 모두 자동으로 읽습니다.
- 좋은 점: 규칙이 짧아 컨텍스트를 적게 씁니다.
- 좋은 점: 코드 리뷰에 스타일 판단의 기준이 생깁니다.
- 나쁜 점: 규칙이 여러 파일에 나뉩니다.
- 나쁜 점: 린터를 더하지 않아 기준 가이드 위반은 리뷰에 의존합니다.

### 확인 방법

- `post-reading` 구현의 코드 리뷰에서 컨벤션 관련 지적이 몇 건 나오는지, 같은 지적이 반복되는지 봅니다.
- Claude Code가 하위 폴더의 `CLAUDE.md`를 그 폴더의 파일을 다룰 때 읽는지 확인합니다.

## 선택지별 장단점

### `docs/conventions.md` 하나에 둡니다

- 좋은 점: 한 곳에서 모두 봅니다.
- 나쁜 점: 에이전트가 직접 찾아 읽어야 하고, 백엔드를 고칠 때도 프론트엔드 규칙까지 읽습니다.

### 린터 설정만 둡니다

- 좋은 점: 규칙이 기계로 강제됩니다.
- 나쁜 점: 폴더 역할, 생성 코드의 원본, 디자인 토큰 사용처럼 린터로 표현할 수 없는 결정이 빠집니다.

## 참고

- [agents.md](https://agents.md): 모노레포는 패키지마다 AGENTS.md, 가장 가까운 파일이 우선
- [Claude Code best practices](https://code.claude.com/docs/en/best-practices), [Claude Code memory](https://code.claude.com/docs/en/memory): 코드를 읽어서 알 수 있는 것은 빼라, 200줄 이하
- [Google Go Style Guide](https://google.github.io/styleguide/go/guide), [Go Code Review Comments](https://go.dev/wiki/CodeReviewComments)
- Next.js 문서 "Project structure": 구성은 하나를 골라 일관되게
- [Custom code review rules for Codex](https://developers.openai.com/blog/custom-code-review-rules-for-codex): 기계적 검사는 CI에, 규칙은 적게 시작
- 자체 판단: 식별자는 영어와 주석은 한국어, 단언 라이브러리 금지, named export, 두 번 나온 지적을 규칙으로 더함
- 관련: ADR-0002, ADR-0012, 가이드 `harness/conventions/README.md`
