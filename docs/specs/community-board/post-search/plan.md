# 구현 계획: 게시글 검색

- 프로젝트 스펙: ../spec.md
- 다루는 시나리오: CB-US-10
- 관련 요구사항: CB-FR-005, CB-FR-006, CB-FR-002(검색 결과의 페이지 이동)
- 상태: 초안
- 최종 갱신: 2026-12-18

## 1. 요약

누구나 목록 화면 위쪽의 검색창에서 검색 조건(제목+내용, 제목, 작성자)을 고르고 검색어를 넣어 게시글을 찾습니다. 검색어가 비어 있으면 전체 목록을 봅니다.
계약의 `GET /posts`에 `field`, `q` 쿼리를 더하고, Go 서버는 같은 조건으로 목록과 페이지 수를 셉니다. 목록 화면은 주소의 `field`, `q`를 읽어 API에 넘기고, 검색창과 페이지 이동 링크가 검색 상태를 이어 갑니다. 테이블은 바꾸지 않습니다.

다루지 않는 요구사항:

- CB-FR-007, CB-FR-008 정렬: CB-US-11. 사용자가 이 기능에서 빼기로 했습니다(progress.md 2026-12-18). 디자인 시안의 정렬 줄(최신순, 조회순, 댓글순)은 만들지 않습니다(CB-D-016).

## 2. 관련 화면

디자인 시안이 시각의 기준이고, 와이어프레임은 구조의 기준입니다(CB-D-011).

| 화면 | 디자인 시안 | 와이어프레임 |
|---|---|---|
| 목록의 검색창 | [Main.dc.html](../../../references/design/community-board/Main.dc.html): `form role="search"`만 다룹니다 | [게시글 목록](../assets/p04-post-list.png) |
| 목록, 검색 결과 없음 | [ListEmpty.dc.html](../../../references/design/community-board/ListEmpty.dc.html) | — |
| 목록, 게시글 없음, 마지막 페이지를 넘음 | [ListNoPosts.dc.html](../../../references/design/community-board/ListNoPosts.dc.html), [ListOutOfRange.dc.html](../../../references/design/community-board/ListOutOfRange.dc.html): 검색창 위치만 다룹니다(`canvas.json` 디자이너 메모 "검색과 정렬 줄을 다른 목록과 같게") | — |

## 3. 기술 맥락

- 언어/버전: Go 1.27, TypeScript 5.9 (Node.js 26)
- 주요 의존성: 기존과 같음(`net/http` ServeMux, pgx, sqlc, oapi-codegen, Next.js 16 App Router, openapi-fetch). 검색창은 Next.js에 들어 있는 `next/form`을 씁니다. 새 의존성이 아닙니다
- 저장소: PostgreSQL 18. 테이블 변경 없음 ([데이터 모델](data-model.md))
- 테스트: 백엔드 `go test`(테스트 DB `community_board_test`), 프론트엔드 Vitest, E2E Playwright(E2E DB `community_board_e2e`)
- 대상 플랫폼: 데스크톱 웹 브라우저
- 프로젝트 유형: 웹 애플리케이션 (`backend/`, `frontend/`)
- 성능 목표: 없음. 프로젝트 스펙에 측정할 수 있는 비기능 요구사항이 없습니다. 검색용 인덱스를 만들지 않습니다
- 제약: `docs/tech-stack.md`의 기술 제약
- 규모/범위: API 경로 1개 변경, 화면 1개 변경, 마이그레이션 없음

이 기능에서 정한 작은 선택:

- **쿼리 이름과 값:** `field`(`all`, `title`, `author`)와 `q`. 값은 시안 `select`의 `option value`와 같습니다. 제약은 data-model.md "검색 조건".
- **일치 규칙:** data-model.md "검색 조건 > 일치 규칙"(CB-D-026, CB-D-027). 검색어를 패턴으로 해석하지 않아야 합니다. `LIKE`를 쓰면 `%`, `_`, `\`를 이스케이프하고, 쓰지 않으면 `strpos(lower(...), lower(...))`처럼 글자 그대로 비교합니다.
- **목록과 페이지 수:** 목록 쿼리와 개수 쿼리에 같은 검색 조건을 넣습니다. 검색 결과의 `totalPages`는 검색 결과의 수로 셉니다. 마지막 페이지를 넘는 `page`는 지금처럼 빈 `items`입니다.
- **API의 잘못된 값:** data-model.md 검색 조건.field, 검색 조건.q. 400은 `page`와 같이 `Error` JSON입니다.
- **화면이 주소를 읽는 법:** `/` 화면은 주소의 `field`, `q`, `page`를 읽습니다.
  - `field`가 세 값이 아니거나 여러 번 오면 `all`로 봅니다(`page`를 1로 보는 것과 같습니다, post-reading plan.md 3절 "페이지").
  - `q`가 여러 번 오면 없는 것으로 봅니다. `q`는 JavaScript `trim()`으로 앞뒤 공백을 지운 값을 씁니다. 지운 값이 비어 있으면 검색하지 않는 상태이고, API에 `field`, `q`를 넘기지 않습니다. 비어 있지 않으면 지운 값을 `q`로 넘깁니다. 화면과 API의 공백 정의가 달라 생기는 차이를 없애려고 화면이 먼저 지웁니다.
- **검색창:** 시안 `Main.dc.html`의 `form role="search"`(검색 조건 `select`, 검색어 `input type="search"`, "검색" 버튼, 숨긴 레이블 "검색 조건", "검색어")를 목록 맨 위, 글쓰기 버튼 줄 위에 둡니다(CB-D-016). `next/form`으로 `action="/"`에 `field`, `q`를 보냅니다. `page`는 보내지 않아 검색하면 1페이지부터 봅니다.
  - 검색창은 주소의 검색 상태를 보입니다. 조건은 위에서 읽은 `field`, 검색어 칸은 주소의 `q` 그대로입니다. `q`가 여러 번 오면 검색어 칸은 비어 있습니다(`ListEmpty.dc.html`이 검색한 값을 보입니다). 다른 주소로 옮기면(검색, 페이지 이동, 뒤로 가기, 머리글 "COMMUNITY") 검색창도 새 주소의 값으로 바뀌어야 합니다.
  - 검색어 칸의 `placeholder`는 시안의 "검색어를 입력하세요"입니다.
- **검색어가 비었을 때:** 검색어를 비우고 검색하면 주소는 `/?field=<조건>&q=`가 되고 전체 목록 1페이지를 보입니다(CB-FR-006). 검색창의 조건은 고른 값 그대로입니다.
- **페이지 이동 링크:** 검색 중이면 페이지 번호와 이전, 다음 5페이지 링크에 `field`와 지운 `q`를 붙입니다. 검색 중이 아니면 지금처럼 `/?page=N`입니다. 목록 주소는 `lib/params.ts`의 도우미 하나가 만듭니다(페이지 링크, "첫 페이지로").
- **화면 상태:** 위에서부터 먼저 맞는 것 하나를 보입니다.
  1. 검색 중이고 `totalPages`가 0: 검색 결과 없음(`ListEmpty.dc.html`). 페이지 이동 영역은 보이지 않습니다.
  2. 검색 중이 아니고 `totalPages`가 0: 게시글 없음(지금과 같음).
  3. `items`가 비어 있음: 마지막 페이지를 넘음(지금과 같음). 검색 중이면 "첫 페이지로" 링크는 같은 검색의 1페이지(`/?field=<조건>&q=<검색어>`)입니다.
  4. 그 밖: 목록과 페이지 이동 영역.
- **검색 결과 없음 문구:** `ListEmpty.dc.html`의 제안 문구를 채택합니다(CB-D-028).
  - 표 `caption`: "게시글 목록 (검색 결과 없음)"
  - 제목: "‘<검색어>’ 검색 결과가 없어요". 검색어는 앞뒤 공백을 지운 값이고, 따옴표는 시안의 ‘ ’입니다.
  - 안내: 조건이 `title`, `author`일 때만 "검색어를 바꾸거나 검색 조건을 ‘제목+내용’으로 넓혀 보세요."를 보입니다. `all`이면 안내 줄이 없습니다.
  - 링크: "전체 목록 보기", `/`.
  - 아이콘: 시안의 돋보기와 가로줄.
- **상세의 "목록으로":** 지금처럼 `/`입니다. 검색 결과로 돌아가는 방법은 브라우저의 뒤로 가기입니다. 스펙이 정하지 않은 동작이라 PM이 정했습니다.
- **시각:** 시안의 검색창 크기와 색은 `Tokens.dc.html` 토큰과 기존 버튼, 입력칸 클래스로 맞춥니다(`frontend/AGENTS.md`, CB-D-021).

## 4. 규칙 점검

| 규칙 | 설계 전 | 설계 후 |
|---|---|---|
| AGENTS.md 생성 코드는 고치지 않고 원본(계약, SQL)을 고쳐 다시 생성 | 통과 | 통과. `posts.yaml`, `posts.sql`만 고치고 `go generate`, `npm run generate:api`로 생성 |
| AGENTS.md 완료 판정은 `scripts/check.sh` exit code | 통과 | 통과. quickstart 자동 검증이 이 명령 |
| docs ADR-0001 표준 ServeMux, Next.js App Router | 통과 | 통과. 기존 핸들러와 `/` 화면을 고칩니다 |
| docs ADR-0002 PostgreSQL, sqlc, goose | 통과 | 통과. 쿼리는 sqlc, 마이그레이션 없음 |
| docs ADR-0003 인증 | 해당 없음 | 해당 없음. 검색은 방문자를 포함해 모두에게 허용(CB-D-006). 상태를 바꾸지 않는 GET이라 Origin 검사도 없음 |
| docs ADR-0004 계약 먼저, 양쪽 코드 생성 | 통과 | 통과. `posts.yaml`의 `GET /posts`에 `field`, `q`를 먼저 더합니다 |
| docs ADR-0005 go test, Vitest, Playwright, 실제 PostgreSQL | 통과 | 통과. 검색 쿼리는 테스트 DB에서 검증, 목 없음 |
| docs ADR-0006 runtime 모듈은 생성 코드만 import | 통과 | 통과 |
| docs ADR-0007 sqlc 전용은 애플리케이션 코드만 | 통과 | 통과. 검색 SQL은 `posts.sql`에 둡니다 |
| docs/tech-stack.md 표에 없는 런타임 의존성 금지 | 통과 | 통과. `next/form`은 Next.js에 들어 있습니다 |
| harness ADR-0006 기능 폴더에 `spec.md`를 두지 않음 | 통과 | 통과 |
| harness ADR-0009 계약은 프로젝트 폴더 | 통과 | 통과. `../contracts/posts.yaml` |
| harness ADR-0014, `backend/AGENTS.md`, `frontend/AGENTS.md` 코드 컨벤션 | 통과 | 통과. 핸들러가 `Queries`를 직접 부름, 목록 전용 컴포넌트는 `app/` 아래, 주소 읽기는 `lib/params.ts` |
| harness ADR-0015, `docs/architecture.md` 불변 조건 | 통과 | 통과. 계약 먼저, 프론트엔드는 API로만 데이터 |
| harness ADR-0026 시나리오 테스트는 사용자 조작으로 이동 | 통과 | 통과. E2E는 검색창에 입력하고 "검색"을 눌러 검색합니다 |
| CB-D-011, CB-D-016, CB-D-028 디자인 시안과 제안 문구 | 통과 | 통과. 3절 "검색창", "검색 결과 없음 문구" |

## 5. 구조

### API 계약

| 계약 파일 | 메서드 | 경로 | 시나리오 |
|---|---|---|---|
| ../contracts/posts.yaml | GET | /posts (`field`, `q` 쿼리 추가, `SearchField` 스키마 추가) | CB-US-10 |

`openapi.yaml`은 이미 `/posts`를 `$ref`로 등록해 바꾸지 않습니다.

### 이 기능의 문서

```
docs/specs/community-board/post-search/
├── plan.md
├── data-model.md
├── quickstart.md
├── tasks.md
├── qa-cases.md
└── progress.md
```

### 소스 코드

```
docs/specs/community-board/contracts/posts.yaml   # GET /posts의 field, q
backend/
  db/queries/posts.sql                # ListPosts, CountPosts에 검색 조건
  internal/db/                        # sqlc 생성 코드
  internal/api/*.gen.go               # oapi-codegen 생성 코드
  internal/server/posts.go            # ListPosts의 field 검사, 검색어 정리
  internal/server/posts_test.go
frontend/
  lib/api/schema.gen.ts               # 생성 타입
  lib/params.ts, lib/params.test.ts   # field, q 읽기
  app/page.tsx                        # 검색 상태, 검색 결과 없음
  app/search-form.tsx                 # 목록 전용 검색창
  app/pagination.tsx                  # 검색 상태를 링크에 붙임
  app/_components/empty-state.tsx     # 안내 문구를 선택으로
  e2e/post-search.spec.ts
```

## 6. 관련 결정

- 프로젝트 스펙 CB-D-006: 검색은 방문자를 포함해 모두에게 허용
- 프로젝트 스펙 CB-D-011, CB-D-016, CB-D-021: 디자인 시안 기준, 미구현 기능 자리, 토큰 기준
- 프로젝트 스펙 CB-D-026: 검색 일치 방식(일부 포함, 작성자 포함, 대소문자 무시)
- 프로젝트 스펙 CB-D-027: 검색어 앞뒤 공백, 공백만 있는 검색어
- 프로젝트 스펙 CB-D-028: 검색 결과 없음 문구
- [docs ADR-0004 API 계약](../../../decisions/0004-api-contract.md)
- harness ADR-0026: 시나리오 테스트의 화면 이동
- 새 ADR 없음

## 7. 복잡도 기록

위반 없음.
