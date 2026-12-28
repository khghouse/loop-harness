# 아키텍처: 커뮤니티 게시판

- 최종 갱신: 2026-12-29
- 작성 규칙: `harness/architecture/README.md`

## 개요

브라우저 → Next.js(Server Component) → Go API → PostgreSQL.
브라우저가 부르는 `/api`는 Next.js가 Go 서버로 넘깁니다. Server Component는 Go 서버를 직접 부릅니다. 렌더링 전에 요청을 돌려보내야 할 때는 Next.js proxy(`frontend/proxy.ts`)가 Go 서버를 부릅니다.
기술 선택과 그 이유는 `docs/tech-stack.md`와 `docs/decisions/`에 있습니다.

## 코드 지도

- `backend/`: Go API 서버. 계약에서 생성한 서버 인터페이스를 `internal/server`가 구현하고, DB는 sqlc 생성 코드로만 접근합니다.
- `backend/db/`: 마이그레이션과 SQL 쿼리. sqlc 생성의 원본입니다.
- `frontend/`: Next.js App Router. 화면과 API 호출.
- `docs/specs/<project>/contracts/`: API 계약. 백엔드 서버 코드와 프론트엔드 타입 생성의 원본입니다.
- `docs/references/design/<project>/`: 화면 시안의 원본.
- `scripts/check.sh`: 전체 검증. `scripts/check-deps.sh`: 의존성 취약점 검사.

패키지와 폴더 안의 역할은 `backend/AGENTS.md`, `frontend/AGENTS.md`에 있습니다.

## 불변 조건

- 생성 코드를 손으로 고치지 않습니다. 원본(계약, SQL)을 고치고 다시 생성합니다.
- 계약을 먼저 바꾸고 코드를 바꿉니다.
- 프론트엔드는 DB에 접근하지 않습니다. 데이터는 계약의 API로만 주고받습니다.
- 애플리케이션 코드의 DB 접근은 sqlc 생성 코드로만 합니다(docs ADR-0007).

## 경계와 공통 관심사

- 시간: API는 UTC(RFC 3339)로 주고받고, 화면은 Asia/Seoul로 보입니다.
- 오류: API는 계약의 `Error` JSON 하나로 응답합니다.
- 인증: 서버 세션과 쿠키(docs ADR-0003).
- DB: 개발(`community_board`), 테스트(`community_board_test`, `go test`), E2E(`community_board_e2e`, Playwright) 세 개로 나뉩니다.

## 환경 변수

| 이름 | 쓰는 곳 | 뜻 | 기본값 |
|---|---|---|---|
| `DATABASE_URL` | Go 서버, `go test` | 접속할 PostgreSQL 주소 | 없음. 없으면 서버가 시작하지 않습니다 |
| `PORT` | Go 서버 | 서버 포트 | `8080` |
| `APP_ORIGIN` | Go 서버 | 앱 출처. 상태를 바꾸는 요청의 `Origin`과 비교합니다(CSRF) | `http://localhost:3000` |
| `API_ORIGIN` | Next.js | Go 서버 주소. `/api` 전달과 Server Component의 API 호출에 씁니다 | `http://localhost:8080` |
| `DEV_DATABASE_URL`, `TEST_DATABASE_URL`, `E2E_DATABASE_URL` | `scripts/check.sh`, Playwright | 검증할 때 쓰는 DB 세 개의 주소 | 로컬 Docker Compose의 세 DB |
| `CI` | Playwright | CI에서 실행 중임을 알립니다 | 없음 |

- 비밀번호 같은 민감한 값은 저장소에 두지 않습니다. 지금 기본값에 들어 있는 DB 계정은 로컬 개발용입니다.
