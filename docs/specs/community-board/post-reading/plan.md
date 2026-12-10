# 구현 계획: 게시글 열람

- 프로젝트 스펙: ../spec.md
- 다루는 시나리오: CB-US-1, CB-US-2
- 관련 요구사항: CB-FR-001, CB-FR-002, CB-FR-003, CB-FR-009, CB-FR-010, CB-FR-018(표시), CB-FR-021(숨김), CB-FR-040(댓글 수)
- 상태: 확정
- 최종 갱신: 2026-12-08

## 1. 요약

방문자가 첫 화면에서 최신 게시글 목록을 20개씩 보고 5페이지 단위로 페이지를 옮기며, 게시글을 골라 상세를 봅니다. 상세를 열 때마다 조회수가 1 오릅니다.
Go 서버가 계약에서 생성한 `GET /posts`, `GET /posts/{postId}`를 제공하고, Next.js의 Server Component가 이를 호출해 화면을 그립니다. 회원, 게시글, 댓글 테이블은 이 기능에서 처음 만듭니다.

다루지 않는 요구사항(같은 화면에 있지만 다른 기능의 시나리오에 속합니다):

- CB-FR-004 글쓰기 버튼: 게시글 작성(CB-US-5)
- CB-FR-005~008 검색과 정렬: CB-US-10, CB-US-11
- CB-FR-011 수정·삭제 버튼: 로그인이 필요합니다. CB-US-7, CB-US-8
- CB-FR-024 댓글 목록: CB-US-6. 이 기능은 목록의 댓글 수만 셉니다
- 로그인, 회원가입 버튼: CB-US-3, CB-US-4

디자인 시안에 보이는 위 영역(검색, 정렬, 글쓰기 버튼, 머리글의 로그인과 회원가입 버튼, 상세의 수정·삭제 버튼과 댓글 영역, 게시글 없음 화면의 "로그인하고 첫 글 쓰기" 버튼)은 만들지 않고 비워 둡니다. 레이아웃은 시안 기준으로 잡습니다(사용자 결정, 2026-12-05). 비워 둔 영역의 자리는 빈 공간으로 남기지 않습니다. 그 기능을 만들 때 시안 위치에 더합니다(CB-D-016).

## 2. 관련 화면

디자인 시안이 시각의 기준이고, 와이어프레임은 구조의 기준입니다(CB-D-011).

| 화면 | 디자인 시안 | 와이어프레임 |
|---|---|---|
| 목록 | [Main.dc.html](../../../references/design/community-board/Main.dc.html) | [게시글 목록](../assets/p04-post-list.png) |
| 목록, 게시글 없음 | [ListNoPosts.dc.html](../../../references/design/community-board/ListNoPosts.dc.html) | — |
| 목록, 마지막 페이지를 넘음 | [ListOutOfRange.dc.html](../../../references/design/community-board/ListOutOfRange.dc.html) | — |
| 상세 | [DetailVisitor.dc.html](../../../references/design/community-board/DetailVisitor.dc.html): 제목, 작성자, 작성일시, 조회수, 본문, "수정됨", "목록으로"만 다룹니다 | [게시글 상세 및 댓글](../assets/p05-post-detail.png) |
| 상세, 찾을 수 없는 게시글 | [DetailNotFound.dc.html](../../../references/design/community-board/DetailNotFound.dc.html) | — |
| 디자인 토큰 | [Tokens.dc.html](../../../references/design/community-board/Tokens.dc.html) | — |

## 3. 기술 맥락

- 언어/버전: Go 1.27, TypeScript 5.9 (Node.js 26)
- 주요 의존성: `net/http` ServeMux, pgx, sqlc, goose, oapi-codegen(`std-http-server`, `strict-server`), `github.com/oapi-codegen/runtime`(생성 코드만, docs ADR-0006), Next.js 16 App Router, openapi-fetch
- 저장소: PostgreSQL 18. 테이블 `members`, `posts`, `comments` ([데이터 모델](data-model.md))
- 테스트: 백엔드 `go test`(테스트 DB `community_board_test`), 프론트엔드 Vitest, E2E Playwright(E2E DB `community_board_e2e`)
- 대상 플랫폼: 데스크톱 웹 브라우저
- 프로젝트 유형: 웹 애플리케이션 (`backend/`, `frontend/`)
- 성능 목표: 없음. 프로젝트 스펙에 측정할 수 있는 비기능 요구사항이 없습니다
- 제약: `docs/tech-stack.md`의 기술 제약
- 규모/범위: API 경로 2개, 화면 2개, 테이블 3개

이 기능에서 정한 작은 선택:

- **목록의 "번호":** 게시글 ID(`Post.id`)를 그대로 보여 줍니다. 삭제된 글이 있으면 번호가 건너뜁니다. (사용자 확인, 2026-11-30)
- **최신순:** `Post.createdAt` 내림차순, 같으면 `Post.id` 내림차순.
- **페이지:** `page` 쿼리(1부터). 한 페이지 크기 20은 서버가 정하고 쿼리로 받지 않습니다. 마지막 페이지를 넘는 `page`는 빈 목록을 줍니다. 1보다 작거나 정수가 아니면 400입니다. 파라미터 바인딩 오류도 계약의 `Error` JSON으로 줍니다. 화면은 `page`가 안전한 양의 정수(10진 숫자만, 앞자리 0 없음, 2,147,483,647 이하)가 아니면 1로 봅니다. 예: `abc`, `0`, `-1`, `2.5`, 아주 큰 수.
- **페이지 이동 영역:** 현재 페이지가 속한 5페이지 묶음의 번호를 보입니다. "다음 5페이지"는 다음 묶음의 첫 페이지, "이전 5페이지"는 이전 묶음의 첫 페이지로 갑니다. 이전이나 다음 묶음이 없으면 그 버튼을 숨기지 않고 비활성으로 보입니다(`Main.dc.html`, `ListOutOfRange.dc.html`, 사용자 결정 2026-12-05). 게시글이 없으면 영역을 보이지 않습니다(`ListNoPosts.dc.html`). 마지막 페이지를 넘는 `page`는 마지막 페이지가 속한 묶음을 보이고, 현재 페이지 표시는 없으며, 이전과 다음 버튼은 묶음 수와 관계없이 모두 비활성입니다(`canvas.json` 디자이너 메모 "없는 페이지에서는 이전과 다음 묶음 버튼을 모두 비활성").
- **목록 표:** 머리글과 값의 정렬은 시안을 따릅니다("번호", "작성일"은 가운데). 열 너비는 시안의 균등 너비가 아니라 와이어프레임 구조처럼 제목 열을 넓게 둡니다. 시안의 균등 너비는 너비를 지정하지 않은 결과로 보고, 와이어프레임이 구조의 기준입니다(CB-D-014).
- **댓글 수:** 삭제되지 않은 댓글(`Comment.deletedAt`이 비어 있음)만 셉니다(CB-FR-040). 댓글이 1개 이상이면 제목 옆에 `[n]`을 보이고, 0개면 보이지 않습니다(프로젝트 스펙 CB-D-013, `Main.dc.html`).
- **조회수 증가:** `GET /posts/{postId}`가 조회수를 1 올리고 올린 값을 돌려줍니다. 한 SQL 문(`UPDATE ... RETURNING`)으로 해서 동시 요청에서도 빠지지 않습니다. 목록의 상세 링크는 프리페치를 끕니다(`prefetch={false}`). 프리페치가 조회수를 올리지 않게 하기 위해서입니다. 브라우저의 뒤로 가기, 앞으로 가기는 새 진입이 아니라 이전 화면의 복원으로 보고 조회수를 올리지 않습니다. 새로고침, 링크 클릭, 주소 직접 입력은 진입입니다(CB-D-015).
- **삭제된 게시글:** 목록에 없고, 상세는 404입니다(프로젝트 스펙 가정 "삭제된 게시글은 상세 화면으로도 열람할 수 없다"). 화면은 Next.js의 `notFound()`를 씁니다. 정수가 아닌 `postId`는 API가 400을 줍니다. 화면은 `postId`가 안전한 양의 정수(10진 숫자만, 앞자리 0 없음, 9,223,372,036,854,775,807 이하)가 아니면 API를 부르지 않고 `notFound()`로 둡니다. 예: `abc`, `0`, `-1`, `1.5`, int64를 넘는 수. 찾을 수 없는 게시글의 화면 응답은 HTTP 200이고, 찾을 수 없음 화면과 `<meta name="robots" content="noindex">`를 보입니다. API는 404입니다. Next.js 스트리밍과 Cache Components에서 스트리밍이 시작된 뒤의 `notFound()`는 상태 코드를 바꾸지 않는 동작으로 받아들입니다(사용자, 2026-12-06. 근거: `frontend/node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/not-found.md`).
- **시각:** API는 RFC 3339(UTC)로 줍니다. 화면은 한국 시간(Asia/Seoul)으로 목록은 `MM.DD`, 상세는 `YYYY.MM.DD HH:mm`로 보입니다(시안 형식). 시간대는 사용자 확인(2026-11-30).
- **"수정됨":** `Post.updatedAt`이 있으면 상세 본문 아래에 "수정됨"과 수정 시각(`YYYY.MM.DD HH:mm`)을 보입니다(`DetailVisitor.dc.html`, 프로젝트 스펙 CB-D-012). 계약 `PostDetail.updatedAt`은 수정된 적이 없으면 없습니다. 수정 여부는 이 필드의 유무로 판단하고 따로 불리언을 두지 않습니다.
- **빈 화면과 문구:** 디자인 시안의 "제안" 문구를 채택합니다(사용자 결정, 2026-12-05). 문구는 시안 파일의 것을 그대로 씁니다.
  - 게시글 없음(`ListNoPosts.dc.html`): "아직 게시글이 없어요"와 안내 문구. "로그인하고 첫 글 쓰기" 버튼은 빼고(1절), 안내 문구는 시안 그대로 둡니다.
  - 마지막 페이지를 넘음(`ListOutOfRange.dc.html`): "N페이지에는 게시글이 없어요", "게시글은 M페이지까지 있어요. 첫 페이지부터 다시 둘러보세요." 안내와 "첫 페이지로"(`/`) 링크. N은 요청한 페이지, M은 전체 페이지 수.
  - 찾을 수 없는 게시글(`DetailNotFound.dc.html`): 삭제된 글, 없는 번호, 잘못된 주소 모두 같은 화면. "게시글을 찾을 수 없어요", "삭제되었거나 주소가 올바르지 않은 게시글이에요."와 "목록으로"(`/`) 링크. 상세 경로의 `not-found.tsx`로 만듭니다.
- **디자인 토큰과 글꼴:** `Tokens.dc.html`의 토큰을 `frontend/app/globals.css`의 `@theme`로 옮기고, 화면은 이 토큰과 Tailwind 클래스만 씁니다(`frontend/AGENTS.md`). 글꼴 Noto Sans KR은 `next/font/google`로 불러옵니다. 새 의존성이 아닙니다.
- **API 호출 위치:** 목록과 상세는 Server Component에서 openapi-fetch로 Go 서버(`API_ORIGIN`)를 직접 부릅니다. 브라우저용 `/api` 경로는 이 기능에서 쓰지 않습니다.
- **회원 테이블:** 작성자 닉네임을 보이려면 회원 테이블이 필요합니다. 프로젝트 스펙 핵심 엔티티의 필드(이메일, 닉네임, 비밀번호, 역할)를 모두 담아 만듭니다. 회원가입 기능이 테이블을 다시 바꾸지 않게 하기 위해서입니다. 비밀번호 해시 방식은 회원가입 기능에서 정하고, 이 기능의 테스트 데이터는 임의 문자열을 넣습니다.

## 4. 규칙 점검

| 규칙 | 설계 전 | 설계 후 |
|---|---|---|
| AGENTS.md 생성 코드는 고치지 않고 원본(계약, SQL)을 고쳐 다시 생성 | 통과 | 통과. 계약과 SQL만 쓰고 생성은 `go generate`, `npm run generate:api` |
| AGENTS.md 완료 판정은 `scripts/check.sh` exit code | 통과 | 통과. quickstart 자동 검증이 이 명령 |
| docs ADR-0001 표준 ServeMux, Next.js App Router | 통과 | 통과. 생성된 핸들러를 기존 ServeMux에 등록 |
| docs ADR-0002 PostgreSQL, sqlc, goose | 통과 | 통과. 마이그레이션은 goose SQL, 쿼리는 sqlc |
| docs ADR-0003 인증 | 해당 없음 | 해당 없음. 두 경로 모두 인증 없이 허용(프로젝트 스펙 3절) |
| docs ADR-0004 계약 먼저, 양쪽 코드 생성 | 통과 | 통과. `posts.yaml`을 먼저 쓰고 서버 인터페이스와 TS 타입을 생성 |
| docs ADR-0005 go test, Vitest, Playwright, 실제 PostgreSQL | 통과 | 통과. DB 테스트는 테스트 DB에서, 목 없음 |
| docs ADR-0006 runtime 모듈은 생성 코드만 import | 통과 | 통과. 손으로 쓴 코드는 import하지 않습니다 |
| docs ADR-0007 sqlc 전용은 애플리케이션 코드만 | 통과 | 통과. 테스트 도우미와 E2E 데이터 준비만 SQL 직접 실행 |
| docs/tech-stack.md 표에 없는 런타임 의존성 금지 | 통과 | 통과. 새 의존성 없음 |
| harness ADR-0006 기능 폴더에 `spec.md`를 두지 않음 | 통과 | 통과 |
| harness ADR-0009 계약은 프로젝트 폴더 | 통과 | 통과. `../contracts/posts.yaml` |
| harness ADR-0014, `backend/AGENTS.md`, `frontend/AGENTS.md` 코드 컨벤션 | 통과 | 통과. 서비스 계층 없이 핸들러가 `Queries`를 부름, 리소스마다 `posts.go`, 경로 전용 컴포넌트는 `app/` 아래, 스타일은 `@theme` 토큰 |
| harness ADR-0015, `docs/architecture.md` 불변 조건 | 통과 | 통과. 계약 먼저, 프론트엔드는 API로만 데이터, 시간은 UTC로 주고 Asia/Seoul로 보임 |
| CB-D-011 디자인 시안이 시각의 기준 | 통과 | 통과. 2절 표의 시안 파일을 따릅니다 |

## 5. 구조

### API 계약

| 계약 파일 | 메서드 | 경로 | 시나리오 |
|---|---|---|---|
| ../contracts/posts.yaml | GET | /posts | CB-US-1 |
| ../contracts/posts.yaml | GET | /posts/{postId} | CB-US-2 |
| ../contracts/openapi.yaml | — | 위 두 경로를 `$ref`로 등록 | CB-US-1, CB-US-2 |

### 이 기능의 문서

```
docs/specs/community-board/post-reading/
├── plan.md
├── data-model.md
├── quickstart.md
├── tasks.md
├── qa-cases.md
└── progress.md
```

### 소스 코드

```
docs/specs/community-board/contracts/
  posts.yaml                          # 새 파일
  openapi.yaml                        # paths에 $ref 추가
backend/
  db/migrations/00001_create_members_posts_comments.sql
  db/queries/posts.sql
  internal/db/                        # sqlc 생성 코드
  internal/api/generate.go            # posts.yaml 모델 생성 줄 추가
  internal/api/server.cfg.yaml        # import-mapping 추가
  internal/api/*.gen.go               # oapi-codegen 생성 코드
  internal/server/server.go           # api.StrictServerInterface 구현체
  internal/server/posts.go            # ListPosts, GetPost
  internal/server/posts_test.go
  internal/testdb/testdb.go           # 테스트 DB 연결, 테이블 비우기, 데이터 넣기
  cmd/server/main.go                  # 생성된 핸들러 등록
  go.mod, go.sum                      # oapi-codegen/runtime
frontend/
  lib/api/schema.gen.ts               # 생성 타입
  lib/api/client.ts                   # 서버용 openapi-fetch 클라이언트
  lib/pagination.ts, lib/pagination.test.ts
  lib/format.ts, lib/format.test.ts
  app/globals.css                     # Tokens.dc.html의 @theme 토큰
  app/layout.tsx                      # lang="ko", 제목, Noto Sans KR, 머리글 COMMUNITY
  app/page.tsx                        # 목록, 게시글 없음, 마지막 페이지를 넘음
  app/pagination.tsx                  # 목록 전용 페이지 이동 영역
  app/posts/[postId]/page.tsx         # 상세
  app/posts/[postId]/not-found.tsx    # 찾을 수 없는 게시글
  e2e/db.ts                           # E2E DB 데이터 준비 (psql)
  e2e/smoke.spec.ts                   # 목록 화면에 맞게 확인
  playwright.config.ts                # E2E 직렬 실행 설정
  e2e/post-list.spec.ts
  e2e/post-detail.spec.ts
docs/tech-stack.md                    # oapi-codegen/runtime 버전 확정
```

## 6. 관련 결정

- [docs ADR-0004 API 계약](../../../decisions/0004-api-contract.md)
- [docs ADR-0006 oapi-codegen runtime 의존성](../../../decisions/0006-oapi-codegen-runtime-dependency.md): 이 기능에서 생성 코드의 import를 확인합니다
- [docs ADR-0007 sqlc 전용 규칙의 범위](../../../decisions/0007-sqlc-only-rule-scope.md)
- 프로젝트 스펙 CB-D-011: 디자인 시안이 시각의 기준
- 프로젝트 스펙 CB-D-012: 상세의 수정 시각 표시
- 프로젝트 스펙 CB-D-013: 댓글 0개면 댓글 수를 보이지 않음
- 프로젝트 스펙 CB-D-014, CB-D-015, CB-D-016: 열 너비, 뒤로 가기 조회수, 미구현 기능 자리
- 새 ADR 없음

## 7. 복잡도 기록

위반 없음.
