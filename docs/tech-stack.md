# 기술 스택

- 최종 갱신: 2026-12-30
- 정확한 버전의 원본: `backend/go.mod`(Go와 런타임 의존성), `backend/tools.mod`(Go 개발 도구), `frontend/package.json`과 `frontend/package-lock.json`(프론트엔드), `compose.yaml`(PostgreSQL 이미지)
- Node.js 버전의 원본: `.node-version`

## 구성

Go API 서버(`backend/`)와 Next.js 웹 앱(`frontend/`)을 한 저장소에 둡니다. 데이터는 PostgreSQL에 저장합니다. 브라우저는 Next.js를 거쳐 같은 출처로 API를 호출합니다.

## 스택

| 영역 | 기술 | 버전 | 용도 | 근거 |
|---|---|---|---|---|
| 백엔드 언어 | Go | 1.27 | API 서버 | docs ADR-0001 |
| HTTP 라우터 | `net/http` ServeMux | Go 표준 | 라우팅 | docs ADR-0001 |
| 프론트엔드 프레임워크 | Next.js (App Router) | 16.4 | 웹 앱 | docs ADR-0001 |
| UI 라이브러리 | React | 19.3 | 화면 컴포넌트 | docs ADR-0001 |
| 프론트엔드 언어 | TypeScript | 5.9 | 타입 검사 | docs ADR-0001 |
| 스타일 | Tailwind CSS | 4.3 | 화면 스타일 | docs ADR-0001 |
| JavaScript 런타임 | Node.js | 26 (LTS) | 프론트엔드 실행과 빌드 | docs ADR-0001 |
| 데이터베이스 | PostgreSQL | 18 | 데이터 저장, 세션 저장 | docs ADR-0002, docs ADR-0003 |
| DB 드라이버 | pgx | 5.13 | PostgreSQL 연결 | docs ADR-0002 |
| 쿼리 코드 생성 | sqlc | 1.31 | SQL에서 Go 코드 생성 | docs ADR-0002 |
| 마이그레이션 | goose | 3.30 | 스키마 변경 | docs ADR-0002 |
| 인증 | 서버 세션 + 쿠키 | — | 로그인 상태 유지 | docs ADR-0003 |
| API 계약 | OpenAPI | 3.1 | 백엔드와 프론트엔드의 계약 | docs ADR-0004 |
| API 호출 | openapi-fetch | 0.17 | 타입이 안전한 API 호출 | docs ADR-0004 |
| 생성 코드 런타임 | `github.com/oapi-codegen/runtime` | 1.10 | oapi-codegen 생성 코드의 파라미터 바인딩. 생성 코드에서만 씁니다 | docs ADR-0006 |
| 비밀번호 해시 | `golang.org/x/crypto` | 0.60 | Argon2id 비밀번호 해시 | docs ADR-0008 |

## 개발 도구

| 영역 | 도구 | 버전 | 근거 |
|---|---|---|---|
| Go 서버 코드 생성 | oapi-codegen | 2.9 | docs ADR-0004 |
| TypeScript 타입 생성 | openapi-typescript | 7.13 | docs ADR-0004 |
| 백엔드 테스트 | `go test` | Go 표준 | docs ADR-0005 |
| 프론트엔드 단위 테스트 | Vitest + React Testing Library | Vitest 5.1, React Testing Library 16.3 | docs ADR-0005 |
| E2E 테스트 | Playwright | 1.65 | docs ADR-0005 |
| 백엔드 포맷과 정적 분석 | `gofmt`, `go vet` | Go 표준 | docs ADR-0005 |
| 백엔드 린트 | golangci-lint(보안 검사 gosec 포함) | 2.15 | docs ADR-0005, docs ADR-0011 |
| 의존성 취약점 검사 | govulncheck, `npm audit` | govulncheck 1.11 | docs ADR-0011 |
| 새 npm 버전의 설치 유예 | npm `min-release-age`(`frontend/.npmrc`) | 7일 | docs ADR-0012 |
| 프론트엔드 린트 | ESLint | 9.39 (`create-next-app` 기본값) | docs ADR-0005 |
| E2E 린트 | eslint-plugin-playwright | 2.12 | docs ADR-0010 |
| Tailwind 클래스 린트 | eslint-plugin-better-tailwindcss | 4.12 | docs ADR-0010 |
| 로컬 DB 실행 | Docker Compose | — | docs ADR-0002 |
| Node.js 버전 관리 | fnm | — | docs ADR-0001 |

## 기술 제약

- 생성된 코드(oapi-codegen, openapi-typescript, sqlc의 결과)는 직접 고치지 않습니다. 원본(계약, SQL)을 고치고 다시 생성합니다. (docs ADR-0002, docs ADR-0004)
- 애플리케이션 코드의 DB 접근은 sqlc가 생성한 코드로만 합니다. 테스트 데이터 준비와 정리, 수동 확인은 SQL을 직접 실행해도 됩니다. ORM은 어디서도 쓰지 않습니다. (docs ADR-0002, docs ADR-0007)
- 인증 정보는 `HttpOnly` 쿠키로만 주고받습니다. 브라우저 저장소(`localStorage` 등)에 두지 않습니다. (docs ADR-0003)
- DB가 관련된 테스트는 실제 PostgreSQL에서 돌립니다. 목으로 대신하지 않습니다. (docs ADR-0005)
- 이 표에 없는 런타임 의존성을 추가하려면 먼저 ADR을 씁니다.
