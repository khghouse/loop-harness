---
status: accepted
date: 2026-12-05
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 아키텍처 문서를 두고, 계층과 테스트 규칙을 패키지 컨벤션에 더합니다

## 맥락과 문제

코드 컨벤션(ADR-0014)을 정한 뒤에도 세 가지가 비어 있었습니다.

- 요청 흐름과 코드 생성 흐름처럼 파일 여러 개를 읽어야 알 수 있는 전체 그림. 기술 스택 가이드는 아키텍처를 "에이전트가 저장소를 직접 읽는다"고 두었습니다.
- 백엔드에 서비스 계층을 둘지 같은 계층 규칙
- 테스트 DB 격리, 병렬 실행, 데이터 준비 같은 테스트 규칙. `post-reading`의 작업 메모에만 있어 다음 기능이 다시 정해야 했습니다.

## 검토한 선택지

- 아키텍처 문서를 `docs/architecture.md`에 두고, 계층과 테스트 규칙은 패키지 `AGENTS.md`에 더합니다
- 아키텍처 문서 없이 패키지 `AGENTS.md`만 둡니다
- 테스트 가이드를 별도 문서로 둡니다

## 결정

선택: "아키텍처 문서를 `docs/architecture.md`에 두고, 계층과 테스트 규칙은 패키지 `AGENTS.md`에 더합니다".

- `docs/architecture.md`에는 개요, 코드 지도, 불변 조건, 경계와 공통 관심사만 둡니다. 구조 ADR이 바뀔 때 다시 봅니다. 작성 방법은 `harness/architecture/README.md`.
- 백엔드는 서비스 계층을 두지 않고 핸들러가 sqlc를 직접 부릅니다. 필요해지면 계층이 아니라 도메인 패키지로 뺍니다.
- 프론트엔드는 Server Component에서 데이터를 가져오고, Client Component에서는 가져오지 않습니다.
- 테스트 규칙은 기준 가이드(Go Test Comments, Next.js Testing)에 없는 프로젝트 결정만 패키지 `AGENTS.md`의 "테스트" 절에 둡니다.

### 결과

- 좋은 점: 에이전트가 고칠 곳을 빨리 찾고, 다음 기능이 테스트 방식을 다시 정하지 않습니다.
- 나쁜 점: 아키텍처 문서가 코드와 어긋날 수 있습니다. 자주 바뀌지 않는 것만 담아 줄입니다.
- 나쁜 점: 계층을 두지 않아, 로직이 커지면 나중에 옮기는 작업이 생깁니다.

### 확인 방법

- `post-reading` 구현에서 테스트가 이 규칙대로 쓰였는지 코드 리뷰로 확인합니다.
- 다음 기능을 시작할 때 아키텍처 문서가 실제 구조와 맞는지 봅니다.

## 선택지별 장단점

### 아키텍처 문서 없이 패키지 `AGENTS.md`만 둡니다

- 좋은 점: 문서가 하나 줄어듭니다.
- 나쁜 점: 패키지 사이의 흐름과 불변 조건을 둘 곳이 없습니다.

### 테스트 가이드를 별도 문서로 둡니다

- 좋은 점: 테스트 규칙이 한곳에 모입니다.
- 나쁜 점: 에이전트가 직접 찾아 읽어야 하고, 백엔드와 프론트엔드 규칙이 섞입니다.

## 참고

- [matklad, ARCHITECTURE.md](https://matklad.github.io/2021/02/06/ARCHITECTURE.md.html), [OpenAI, Harness engineering](https://openai.com/index/harness-engineering/), [Anthropic, Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [go.dev, Organizing a Go module](https://go.dev/doc/modules/layout): 계층을 정하지 않고 도메인 패키지로 나눔
- [Go Test Comments](https://go.dev/wiki/TestComments), [Google Go Best Practices](https://google.github.io/styleguide/go/best-practices), Next.js 문서 "Testing"
- 자체 판단: 서비스 계층을 두지 않음, `t.Parallel`을 쓰지 않음, `go-cmp`를 넣지 않음, `getByRole`
- 관련: ADR-0014, docs ADR-0005, docs ADR-0007
