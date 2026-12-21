# 구현 계획: 게시글 정렬

- 프로젝트 스펙: ../spec.md
- 다루는 시나리오: CB-US-11
- 관련 요구사항: CB-FR-007, CB-FR-008, CB-FR-002(정렬한 목록의 페이지 이동), CB-FR-005(검색 결과의 정렬)
- 상태: 초안
- 최종 갱신: 2026-12-21

## 1. 요약

누구나 목록 화면의 정렬 줄에서 최신순(기본), 조회순, 댓글순을 골라 목록을 정렬합니다. 검색 결과에도 같은 정렬이 적용되고, 고른 정렬은 목록 안에서 이동하는 동안 이어집니다(CB-D-029).
계약의 `GET /posts`에 `sort` 쿼리를 더하고, Go 서버는 목록 쿼리의 순서를 그 값으로 정합니다. 목록 화면은 주소의 `sort`를 읽어 API에 넘기고, 정렬 줄, 검색창, 페이지 이동 링크, 목록 안의 안내 링크가 정렬을 이어 갑니다. 테이블은 바꾸지 않습니다.

다루지 않는 요구사항: 없습니다. 정렬은 이 기능에서 모두 다룹니다.

## 2. 관련 화면

디자인 시안이 시각의 기준이고, 와이어프레임은 구조의 기준입니다(CB-D-011).

| 화면 | 디자인 시안 | 와이어프레임 |
|---|---|---|
| 목록의 정렬 줄(최신순 선택) | [Main.dc.html](../../../references/design/community-board/Main.dc.html): `nav aria-label="정렬"`만 다룹니다 | [게시글 목록](../assets/p04-post-list.png) ② |
| 목록의 정렬 줄(조회순 선택) | [ListMember.dc.html](../../../references/design/community-board/ListMember.dc.html): `nav aria-label="정렬"`만 다룹니다 | — |
| 검색 결과 없음, 게시글 없음, 마지막 페이지를 넘음 | [ListEmpty.dc.html](../../../references/design/community-board/ListEmpty.dc.html), [ListNoPosts.dc.html](../../../references/design/community-board/ListNoPosts.dc.html), [ListOutOfRange.dc.html](../../../references/design/community-board/ListOutOfRange.dc.html): 정렬 줄 위치만 다룹니다(`canvas.json` 디자이너 메모 "검색과 정렬 줄을 다른 목록과 같게") | — |

## 3. 기술 맥락

- 언어/버전: Go 1.27, TypeScript 5.9 (Node.js 26)
- 주요 의존성: 기존과 같음(`net/http` ServeMux, pgx, sqlc, oapi-codegen, Next.js 16 App Router, openapi-fetch)
- 저장소: PostgreSQL 18. 테이블 변경 없음 ([데이터 모델](data-model.md))
- 테스트: 백엔드 `go test`(테스트 DB `community_board_test`), 프론트엔드 Vitest, E2E Playwright(E2E DB `community_board_e2e`)
- 대상 플랫폼: 데스크톱 웹 브라우저
- 프로젝트 유형: 웹 애플리케이션 (`backend/`, `frontend/`)
- 성능 목표: 없음. 프로젝트 스펙에 측정할 수 있는 비기능 요구사항이 없습니다. 정렬용 인덱스를 만들지 않습니다
- 제약: `docs/tech-stack.md`의 기술 제약
- 규모/범위: API 경로 1개 변경, 화면 1개 변경, 마이그레이션 없음

이 기능에서 정한 작은 선택:

- **쿼리 이름과 값:** `sort`(`latest`, `views`, `comments`). 제약과 순서 규칙은 data-model.md "정렬 조건".
- **같은 값의 순서:** 조회수나 댓글 수가 같으면 최신순으로 놓습니다(data-model.md "정렬 조건 > 순서 규칙"). 스펙이 정하지 않은 동작이라 PM이 정했습니다. 페이지를 옮길 때 같은 글이 두 번 나오거나 빠지지 않게 순서를 하나로 정하기 위해서입니다.
- **목록과 페이지 수:** 정렬은 목록 쿼리의 순서만 바꿉니다. 개수 쿼리와 `totalPages`, 검색 조건, 페이지 크기는 그대로입니다. 순서는 SQL 한 곳(`ListPosts`)에서 정하고, `sort`별로 쿼리를 나누지 않습니다.
- **API의 잘못된 값:** data-model.md 정렬 조건.sort. 400은 `field`, `page`와 같이 `Error` JSON입니다.
- **화면이 주소를 읽는 법:** `/` 화면은 주소의 `sort`를 읽습니다. 세 값이 아니거나 여러 번 오면 `latest`로 봅니다(`field`를 `all`로 보는 것과 같습니다, post-search plan.md 3절 "화면이 주소를 읽는 법"). 화면은 읽은 값을 API에 넘깁니다.
- **주소의 정렬:** 최신순이면 주소에 `sort`를 붙이지 않습니다. 조회순, 댓글순이면 `sort=views`, `sort=comments`를 붙입니다. 기존 목록 주소(`/`, `/?page=N`, 검색 주소)는 그대로 최신순입니다. 목록 주소는 `lib/params.ts`의 도우미 하나가 만듭니다(정렬 링크, 페이지 링크, "첫 페이지로", "전체 목록 보기").
- **정렬 줄:** 시안 `Main.dc.html`의 `nav aria-label="정렬"`(최신순, 조회순, 댓글순 링크)을 검색창 아래, 글쓰기 버튼과 같은 줄 왼쪽에 둡니다(CB-D-016). 글쓰기 버튼은 그 줄 오른쪽입니다.
  - 고른 정렬의 링크에 `aria-current="true"`, 체크 아이콘, `primary-soft` 배경을 줍니다(`Main.dc.html`, `ListMember.dc.html`, `Tokens.dc.html`). 나머지는 시안의 기본 모양입니다.
  - 정렬 링크는 지금의 검색 상태(`field`, 지운 `q`)를 이어 가고 `page`는 붙이지 않습니다. 정렬을 바꾸면 같은 검색의 1페이지를 봅니다. 스펙이 정하지 않은 동작이라 PM이 정했습니다. 지금 고른 정렬의 링크도 같은 규칙의 1페이지 주소입니다.
  - 정렬 줄은 화면 상태(post-search plan.md 3절 "화면 상태") 네 가지 모두에서 보입니다(시안 네 화면 모두에 있음).
- **정렬 유지(CB-D-029):** 목록 안의 이동은 고른 정렬을 이어 갑니다.
  - 검색창: 최신순이 아니면 숨긴 `sort` 값을 함께 보냅니다. 검색하면 같은 정렬의 1페이지입니다(CB-US-11 시나리오 3).
  - 페이지 이동 링크와 "첫 페이지로": 지금 검색 상태와 정렬을 붙입니다.
  - "전체 목록 보기"(검색 결과 없음): 검색은 지우고 정렬은 붙입니다. 예: 댓글순이면 `/?sort=comments`.
  - 뒤로 가기: 주소에 정렬이 있으므로 그 주소의 정렬로 보입니다. 글을 등록한 뒤 상세에서 뒤로 가기를 해도 같습니다. 등록은 기록을 바꿔 상세로 가므로(post-writing plan.md 3절 "등록 성공") 뒤로 가기는 글쓰기를 누른 목록 주소이고, 그 정렬로 보입니다. 조회순, 댓글순이면 새 글이 맨 위가 아닐 수 있습니다. CB-US-5 수용 시나리오 1의 "목록 맨 위"는 최신순 목록을 뜻합니다(CB-D-029). post-writing의 등록 동작은 바꾸지 않습니다.
  - 로그인 뒤 돌아오기: 머리글 "로그인"은 지금 주소를 쿼리까지 담아 로그인 뒤 그 주소로 돌아가므로(member-auth plan.md 3절 "로그인 뒤 돌아가기") 고른 정렬 그대로입니다(CB-D-029). 바꾸지 않습니다.
  - 목록을 떠났다가 다른 화면의 링크로 돌아오면 최신순입니다. 상세의 "목록으로", 머리글 "COMMUNITY", 글 작성 화면의 "취소", 게시글 삭제 뒤 이동은 지금처럼 `/`이고 바꾸지 않습니다. 브라우저에 정렬을 저장하지 않습니다.
- **조회순과 조회수:** 상세를 열면 조회수가 오르므로(post-reading plan.md 3절 "조회수 증가"), 조회순 목록에서 상세를 열고 돌아오면 순서가 바뀔 수 있습니다. 페이지 사이에서 글이 옮겨 가 보일 수도 있습니다. 목록은 요청한 때의 값으로 정렬하고, 이 차이는 받아들입니다.
- **댓글 수 표시:** 정렬의 댓글 수는 목록에 보이는 댓글 수(post-reading plan.md 3절 "댓글 수")와 같은 값입니다. 화면이 상세에서 돌아올 때 고쳐 보이는 댓글 수(`app/comment-count.tsx`)는 순서를 바꾸지 않습니다.
- **시각:** 시안의 정렬 링크 크기와 색은 `Tokens.dc.html` 토큰과 기존 클래스로 맞춥니다(`frontend/AGENTS.md`, CB-D-021).

## 4. 규칙 점검

| 규칙 | 설계 전 | 설계 후 |
|---|---|---|
| AGENTS.md 생성 코드는 고치지 않고 원본(계약, SQL)을 고쳐 다시 생성 | 통과 | 통과. `posts.yaml`, `posts.sql`만 고치고 `go generate`, `npm run generate:api`로 생성 |
| AGENTS.md 완료 판정은 `scripts/check.sh` exit code | 통과 | 통과. quickstart 자동 검증이 이 명령 |
| docs ADR-0001 표준 ServeMux, Next.js App Router | 통과 | 통과. 기존 핸들러와 `/` 화면을 고칩니다 |
| docs ADR-0002 PostgreSQL, sqlc, goose | 통과 | 통과. 쿼리는 sqlc, 마이그레이션 없음 |
| docs ADR-0003 인증 | 해당 없음 | 해당 없음. 정렬은 방문자를 포함해 모두에게 허용(CB-D-006). 상태를 바꾸지 않는 GET이라 Origin 검사도 없음 |
| docs ADR-0004 계약 먼저, 양쪽 코드 생성 | 통과 | 통과. `posts.yaml`의 `GET /posts`에 `sort`를 먼저 더합니다 |
| docs ADR-0005 go test, Vitest, Playwright, 실제 PostgreSQL | 통과 | 통과. 정렬 쿼리는 테스트 DB에서 검증, 목 없음 |
| docs ADR-0006 runtime 모듈은 생성 코드만 import | 통과 | 통과 |
| docs ADR-0007 sqlc 전용은 애플리케이션 코드만 | 통과 | 통과. 정렬 SQL은 `posts.sql`에 둡니다 |
| docs/tech-stack.md 표에 없는 런타임 의존성 금지 | 통과 | 통과. 새 의존성 없음 |
| harness ADR-0006 기능 폴더에 `spec.md`를 두지 않음 | 통과 | 통과 |
| harness ADR-0009 계약은 프로젝트 폴더 | 통과 | 통과. `../contracts/posts.yaml` |
| harness ADR-0014, `backend/AGENTS.md`, `frontend/AGENTS.md` 코드 컨벤션 | 통과 | 통과. 핸들러가 `Queries`를 직접 부름, 목록 전용 컴포넌트는 `app/` 아래, 주소 읽기는 `lib/params.ts` |
| harness ADR-0015, `docs/architecture.md` 불변 조건 | 통과 | 통과. 계약 먼저, 프론트엔드는 API로만 데이터 |
| harness ADR-0026 시나리오 테스트는 사용자 조작으로 이동 | 통과 | 통과. E2E는 정렬 링크, 검색창, 페이지 링크를 눌러 이동합니다 |
| CB-D-011, CB-D-016, CB-D-021 디자인 시안과 토큰 | 통과 | 통과. 3절 "정렬 줄", "시각" |
| CB-D-029 정렬 유지 범위 | 통과 | 통과. 3절 "정렬 유지" |

## 5. 구조

### API 계약

| 계약 파일 | 메서드 | 경로 | 시나리오 |
|---|---|---|---|
| ../contracts/posts.yaml | GET | /posts (`sort` 쿼리 추가, `PostSort` 스키마 추가) | CB-US-11 |

`openapi.yaml`은 이미 `/posts`를 `$ref`로 등록해 바꾸지 않습니다.

### 이 기능의 문서

```
docs/specs/community-board/post-sort/
├── plan.md
├── data-model.md
├── quickstart.md
├── tasks.md
├── qa-cases.md
└── progress.md
```

### 소스 코드

```
docs/specs/community-board/contracts/posts.yaml   # GET /posts의 sort
backend/
  db/queries/posts.sql                # ListPosts의 정렬
  internal/db/                        # sqlc 생성 코드
  internal/api/*.gen.go               # oapi-codegen 생성 코드
  internal/server/posts.go            # ListPosts의 sort 검사
  internal/server/posts_test.go
frontend/
  lib/api/schema.gen.ts               # 생성 타입
  lib/params.ts, lib/params.test.ts   # sort 읽기, 목록 주소에 sort
  app/page.tsx                        # 정렬 상태, 정렬 줄 자리, "전체 목록 보기"
  app/sort-nav.tsx                    # 목록 전용 정렬 줄
  app/search-form.tsx                 # 숨긴 sort
  app/pagination.tsx                  # 정렬을 링크에 붙임
  e2e/post-sort.spec.ts
  e2e/db.ts                           # 필요하면 데이터 준비 함수 추가
```

## 6. 관련 결정

- 프로젝트 스펙 CB-D-006: 정렬은 방문자를 포함해 모두에게 허용
- 프로젝트 스펙 CB-D-011, CB-D-016, CB-D-021: 디자인 시안 기준, 미구현 기능 자리, 토큰 기준
- 프로젝트 스펙 CB-D-029: 고른 정렬을 유지하는 범위
- [docs ADR-0004 API 계약](../../../decisions/0004-api-contract.md)
- harness ADR-0026: 시나리오 테스트의 화면 이동
- 새 ADR 없음

## 7. 복잡도 기록

위반 없음.
