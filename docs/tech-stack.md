# 기술 스택

- 최종 갱신: 2026-11-28
- 정확한 버전의 원본: 아직 없음. 프로젝트 뼈대를 만들면 `backend/go.mod`, `frontend/package.json`으로 바꾼다. 그 전까지 버전은 ADR에서 정한 값과 2026-11-27 기준 최신 버전이다.
- Node.js 버전의 원본: `.node-version`

## 구성

Go API 서버(`backend/`)와 Next.js 웹 앱(`frontend/`)을 한 저장소에 둔다. 데이터는 PostgreSQL에 저장한다. 브라우저는 Next.js를 거쳐 같은 출처로 API를 호출한다.

## 스택

| 영역 | 기술 | 버전 | 용도 | 근거 |
|---|---|---|---|---|
| 백엔드 언어 | Go | 1.27 | API 서버 | docs ADR-0001 |
| HTTP 라우터 | `net/http` ServeMux | Go 표준 | 라우팅 | docs ADR-0001 |
| 프론트엔드 프레임워크 | Next.js (App Router) | 16 | 웹 앱 | docs ADR-0001 |
| UI 라이브러리 | React | 19 | 화면 컴포넌트 | docs ADR-0001 |
| 프론트엔드 언어 | TypeScript | 뼈대 생성 시 확정 | 타입 검사 | docs ADR-0001 |
| 스타일 | Tailwind CSS | 4 | 화면 스타일 | docs ADR-0001 |
| JavaScript 런타임 | Node.js | 26 (LTS) | 프론트엔드 실행과 빌드 | docs ADR-0001 |
| 데이터베이스 | PostgreSQL | 뼈대 생성 시 확정 | 데이터 저장, 세션 저장 | docs ADR-0002, docs ADR-0003 |
| DB 드라이버 | pgx | 뼈대 생성 시 확정 | PostgreSQL 연결 | docs ADR-0002 |
| 쿼리 코드 생성 | sqlc | 뼈대 생성 시 확정 | SQL에서 Go 코드 생성 | docs ADR-0002 |
| 마이그레이션 | goose | 뼈대 생성 시 확정 | 스키마 변경 | docs ADR-0002 |
| 인증 | 서버 세션 + 쿠키 | — | 로그인 상태 유지 | docs ADR-0003 |
| API 계약 | OpenAPI | 3.1 | 백엔드와 프론트엔드의 계약 | docs ADR-0004 |
| API 호출 | openapi-fetch | 0.17 | 타입이 안전한 API 호출 | docs ADR-0004 |
| 생성 코드 런타임 | `github.com/oapi-codegen/runtime` | 뼈대 생성 시 확정 | oapi-codegen 생성 코드의 파라미터 바인딩. 생성 코드에서만 쓴다 | docs ADR-0006 |

## 개발 도구

| 영역 | 도구 | 버전 | 근거 |
|---|---|---|---|
| Go 서버 코드 생성 | oapi-codegen | 2.8 이상 | docs ADR-0004 |
| TypeScript 타입 생성 | openapi-typescript | 7 | docs ADR-0004 |
| 백엔드 테스트 | `go test` | Go 표준 | docs ADR-0005 |
| 프론트엔드 단위 테스트 | Vitest + React Testing Library | Vitest 5 | docs ADR-0005 |
| E2E 테스트 | Playwright | 1.65 | docs ADR-0005 |
| 백엔드 포맷과 정적 분석 | `gofmt`, `go vet` | Go 표준 | docs ADR-0005 |
| 백엔드 린트 | golangci-lint | 뼈대 생성 시 확정 | docs ADR-0005 |
| 프론트엔드 린트 | ESLint | `create-next-app` 기본값 | docs ADR-0005 |
| 로컬 DB 실행 | Docker Compose | — | docs ADR-0002 |
| Node.js 버전 관리 | fnm | — | docs ADR-0001 |

## 기술 제약

- 생성된 코드(oapi-codegen, openapi-typescript, sqlc의 결과)는 직접 고치지 않는다. 원본(계약, SQL)을 고치고 다시 생성한다. (docs ADR-0002, docs ADR-0004)
- 애플리케이션 코드의 DB 접근은 sqlc가 생성한 코드로만 한다. 테스트 데이터 준비와 정리, 수동 확인은 SQL을 직접 실행해도 된다. ORM은 어디서도 쓰지 않는다. (docs ADR-0002, docs ADR-0007)
- 인증 정보는 `HttpOnly` 쿠키로만 주고받는다. 브라우저 저장소(`localStorage` 등)에 두지 않는다. (docs ADR-0003)
- DB가 관련된 테스트는 실제 PostgreSQL에서 돌린다. 목으로 대신하지 않는다. (docs ADR-0005)
- 이 표에 없는 런타임 의존성을 추가하려면 먼저 ADR을 쓴다.
