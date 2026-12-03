# 구현 계획: 게시글 열람

- 프로젝트 스펙: ../spec.md
- 다루는 시나리오: CB-US-1, CB-US-2
- 관련 요구사항: CB-FR-001, CB-FR-002, CB-FR-003, CB-FR-009, CB-FR-010, CB-FR-018(표시), CB-FR-021(숨김), CB-FR-040(댓글 수)
- 상태: 확정
- 최종 갱신: 2026-12-03

## 1. 요약

방문자가 첫 화면에서 최신 게시글 목록을 20개씩 보고 5페이지 단위로 페이지를 옮기며, 게시글을 골라 상세를 본다. 상세를 열 때마다 조회수가 1 오른다.
Go 서버가 계약에서 생성한 `GET /posts`, `GET /posts/{postId}`를 제공하고, Next.js의 Server Component가 이를 호출해 화면을 그린다. 회원, 게시글, 댓글 테이블은 이 기능에서 처음 만든다.

다루지 않는 요구사항(같은 화면에 있지만 다른 기능의 시나리오에 속한다):

- CB-FR-004 글쓰기 버튼: 게시글 작성(CB-US-5)
- CB-FR-005~008 검색과 정렬: CB-US-10, CB-US-11
- CB-FR-011 수정·삭제 버튼: 로그인이 필요하다. CB-US-7, CB-US-8
- CB-FR-024 댓글 목록: CB-US-6. 이 기능은 목록의 댓글 수만 센다
- 로그인, 회원가입 버튼: CB-US-3, CB-US-4

## 2. 관련 화면

- [게시글 목록](../assets/p04-post-list.png)
- [게시글 상세 및 댓글](../assets/p05-post-detail.png): 제목, 작성자, 작성일시, 조회수, 본문, "목록으로" 링크만 다룬다

## 3. 기술 맥락

- 언어/버전: Go 1.27, TypeScript 5.9 (Node.js 26)
- 주요 의존성: `net/http` ServeMux, pgx, sqlc, goose, oapi-codegen(`std-http-server`, `strict-server`), `github.com/oapi-codegen/runtime`(생성 코드만, docs ADR-0006), Next.js 16 App Router, openapi-fetch
- 저장소: PostgreSQL 18. 테이블 `members`, `posts`, `comments` ([데이터 모델](data-model.md))
- 테스트: 백엔드 `go test`(테스트 DB `community_board_test`), 프론트엔드 Vitest, E2E Playwright(E2E DB `community_board_e2e`)
- 대상 플랫폼: 데스크톱 웹 브라우저
- 프로젝트 유형: 웹 애플리케이션 (`backend/`, `frontend/`)
- 성능 목표: 없음. 프로젝트 스펙에 측정할 수 있는 비기능 요구사항이 없다
- 제약: `docs/tech-stack.md`의 기술 제약
- 규모/범위: API 경로 2개, 화면 2개, 테이블 3개

이 기능에서 정한 작은 선택:

- **목록의 "번호":** 게시글 ID(`Post.id`)를 그대로 보여 준다. 삭제된 글이 있으면 번호가 건너뛴다. (사용자 확인, 2026-11-30)
- **최신순:** `Post.createdAt` 내림차순, 같으면 `Post.id` 내림차순.
- **페이지:** `page` 쿼리(1부터). 한 페이지 크기 20은 서버가 정하고 쿼리로 받지 않는다. 마지막 페이지를 넘는 `page`는 빈 목록을 준다. 1보다 작거나 정수가 아니면 400이다. 파라미터 바인딩 오류도 계약의 `Error` JSON으로 준다. 화면은 숫자가 아니거나 1보다 작은 `page`를 1로 본다.
- **페이지 이동 영역:** 현재 페이지가 속한 5페이지 묶음의 번호를 보인다. ▶는 다음 묶음의 첫 페이지, ◀는 이전 묶음의 첫 페이지로 간다. 묶음이 없으면 화살표를 보이지 않는다. 게시글이 없으면 영역을 보이지 않는다. 마지막 페이지를 넘는 `page`는 빈 목록 안내를 보이고, 페이지 이동 영역은 마지막 페이지가 속한 묶음을 보인다.
- **댓글 수:** 삭제되지 않은 댓글(`Comment.deletedAt`이 비어 있음)만 센다(CB-FR-040). 0이어도 `[0]`으로 보인다.
- **조회수 증가:** `GET /posts/{postId}`가 조회수를 1 올리고 올린 값을 돌려준다. 한 SQL 문(`UPDATE ... RETURNING`)으로 해서 동시 요청에서도 빠지지 않는다. 목록의 상세 링크는 프리페치를 끈다(`prefetch={false}`). 프리페치가 조회수를 올리지 않게 하기 위해서다.
- **삭제된 게시글:** 목록에 없고, 상세는 404다(프로젝트 스펙 가정 "삭제된 게시글은 상세 화면으로도 열람할 수 없다"). 화면은 Next.js의 `notFound()`를 쓴다. 정수가 아닌 `postId`는 API가 400을 주고, 화면은 API를 부르지 않고 `notFound()`로 둔다.
- **시각:** API는 RFC 3339(UTC)로 준다. 화면은 한국 시간(Asia/Seoul)으로 목록은 `MM.DD`, 상세는 `YYYY.MM.DD HH:mm`로 보인다(시안 형식). 시간대는 사용자 확인(2026-11-30).
- **"수정됨":** `Post.updatedAt`이 있으면 상세 본문 아래에 "수정됨"을 보인다.
- **API 호출 위치:** 목록과 상세는 Server Component에서 openapi-fetch로 Go 서버(`API_ORIGIN`)를 직접 부른다. 브라우저용 `/api` 경로는 이 기능에서 쓰지 않는다.
- **회원 테이블:** 작성자 닉네임을 보이려면 회원 테이블이 필요하다. 프로젝트 스펙 핵심 엔티티의 필드(이메일, 닉네임, 비밀번호, 역할)를 모두 담아 만든다. 회원가입 기능이 테이블을 다시 바꾸지 않게 하기 위해서다. 비밀번호 해시 방식은 회원가입 기능에서 정하고, 이 기능의 테스트 데이터는 임의 문자열을 넣는다.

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
| docs ADR-0006 runtime 모듈은 생성 코드만 import | 통과 | 통과. 손으로 쓴 코드는 import하지 않는다 |
| docs ADR-0007 sqlc 전용은 애플리케이션 코드만 | 통과 | 통과. 테스트 도우미와 E2E 데이터 준비만 SQL 직접 실행 |
| docs/tech-stack.md 표에 없는 런타임 의존성 금지 | 통과 | 통과. 새 의존성 없음 |
| harness ADR-0006 기능 폴더에 `spec.md`를 두지 않음 | 통과 | 통과 |
| harness ADR-0009 계약은 프로젝트 폴더 | 통과 | 통과. `../contracts/posts.yaml` |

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
  app/layout.tsx                      # lang="ko", 제목 COMMUNITY
  app/page.tsx                        # 목록
  app/_components/pagination.tsx
  app/posts/[postId]/page.tsx         # 상세
  e2e/db.ts                           # E2E DB 데이터 준비 (psql)
  e2e/smoke.spec.ts                   # 목록 화면에 맞게 확인
  playwright.config.ts                # E2E 직렬 실행 설정
  e2e/post-list.spec.ts
  e2e/post-detail.spec.ts
docs/tech-stack.md                    # oapi-codegen/runtime 버전 확정
```

## 6. 관련 결정

- [docs ADR-0004 API 계약](../../../decisions/0004-api-contract.md)
- [docs ADR-0006 oapi-codegen runtime 의존성](../../../decisions/0006-oapi-codegen-runtime-dependency.md): 이 기능에서 생성 코드의 import를 확인한다
- [docs ADR-0007 sqlc 전용 규칙의 범위](../../../decisions/0007-sqlc-only-rule-scope.md)
- 새 ADR 없음

## 7. 복잡도 기록

위반 없음.
