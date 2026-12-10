---
status: accepted
date: 2026-11-27
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 테스트는 go test, Vitest, Playwright로, 린트는 golangci-lint와 ESLint로 합니다

## 맥락과 문제

기능 명세는 시나리오마다 테스트를 필수로 하고, 완료는 테스트의 exit code로 판정합니다(harness ADR-0008). 백엔드와 프론트엔드의 테스트 도구와 린트 도구를 정해야 합니다.

## 검토한 선택지

- 프론트엔드 단위 테스트: Vitest / Jest
- 프론트엔드 린트: ESLint / Biome
- DB가 관련된 백엔드 테스트: 실제 PostgreSQL / 목(mock)

## 결정

선택:

- **백엔드 테스트:** 표준 `go test`. DB가 관련된 테스트는 Docker Compose로 띄운 실제 PostgreSQL에서 돌립니다.
- **프론트엔드 단위 테스트:** Vitest + React Testing Library.
- **E2E 테스트:** Playwright. async Server Component와 사용자 흐름은 E2E로 검증합니다.
- **백엔드 린트와 포맷:** `gofmt`, `go vet`, golangci-lint.
- **프론트엔드 린트:** ESLint (`create-next-app` 기본값).

이유:

- Next.js 공식 테스트 가이드가 Vitest와 Playwright 설정을 안내합니다. Vitest는 async Server Component를 지원하지 않아, 그 부분은 E2E로 검증하라고 합니다.
- ESLint는 `create-next-app`의 기본 선택입니다. Biome은 기본 선택지에 없습니다.
- sqlc는 SQL을 직접 쓰므로, 목으로는 쿼리의 실제 동작을 검증할 수 없습니다.

### 결과

- 좋은 점: 각 도구가 Go와 Next.js의 공식 또는 기본 선택입니다.
- 나쁜 점: DB 테스트를 돌리려면 Docker가 필요합니다.
- 나쁜 점: 프론트엔드 포맷 도구는 정하지 않았습니다. 필요해지면 ADR을 씁니다.
- 다음 할 일: 이 도구들을 한 번에 실행하는 검증 명령을 정해 AGENTS.md에 적습니다.

## 참고

- 근거 레퍼런스:
  - [Next.js testing](https://nextjs.org/docs/app/guides/testing), [Next.js Vitest](https://nextjs.org/docs/app/guides/testing/vitest): Vitest와 Playwright, async Server Component 제약
  - [Next.js create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app): ESLint 기본값
- 확인하지 못한 것: golangci-lint v2의 권장 린터 구성
- 관련: docs ADR-0001, docs ADR-0002, harness ADR-0008
