# 작업: 게시글 열람

- 입력: plan.md, data-model.md, quickstart.md, ../spec.md, ../contracts/

## 형식

`- [ ] T001 [P] [<PREFIX>-US-N] 설명과 파일 경로`

- `[P]`: 다른 파일을 다루고 앞선 작업에 의존하지 않아 병렬로 할 수 있습니다.
- `[<PREFIX>-US-N]`: 이 작업이 속한 시나리오. 시나리오 단계의 작업에만 붙입니다.
- 필드 제약을 구현하는 작업은 `data-model.md`의 `<엔티티>.<필드>`를 적습니다.

## 1단계: 준비

- [X] T001 마이그레이션으로 `members`, `posts`, `comments` 테이블을 만듭니다. 필수, 고유, 기본값, 참조와 길이·범위 CHECK 제약을 data-model.md의 Member.id~createdAt, Post.id~deletedAt, Comment.id~deletedAt 그대로 겁니다. 값은 data-model.md에서 읽습니다. 목록 정렬용 인덱스(삭제되지 않은 게시글의 `created_at DESC, id DESC`)와 댓글 수 집계용 `comments(post_id)` 인덱스를 둡니다. 검증: 개발 DB와 테스트 DB에 `goose up` 뒤 `goose down`, 다시 `up`이 성공합니다. `backend/db/migrations/00001_create_members_posts_comments.sql`
  - 구현 시 확인: 길이 CHECK는 바이트가 아니라 글자 수(`char_length`)로 겁니다.
- [X] T002 계약 진입 파일의 `posts.yaml` 모델 생성을 연결합니다. `go:generate` 줄과 `server.cfg.yaml`의 `import-mapping`을 각 파일의 주석대로 더하고, 백엔드와 프론트엔드 코드를 생성합니다. 생성 코드가 `github.com/oapi-codegen/runtime`을 import하면 `go mod tidy`로 `go.mod`에 들입니다. 검증: `go vet ./...` 통과, `frontend/lib/api/schema.gen.ts`에 `/posts`, `/posts/{postId}`가 있습니다. `backend/internal/api/generate.go`, `backend/internal/api/server.cfg.yaml`, `backend/internal/api/*.gen.go`, `backend/go.mod`, `backend/go.sum`, `frontend/lib/api/schema.gen.ts`
  - 구현 시 확인: 진입 파일의 `$ref`에서 `{postId}`를 담은 JSON 포인터(`~1posts~1{postId}`)를 oapi-codegen이 읽는지. openapi-typescript 7.13.0은 읽습니다(PM이 scratchpad에서 생성해 확인). 안 되면 `%7BpostId%7D`로 인코딩해 봅니다.

## 2단계: 기반

- [X] T003 테스트 DB 도우미 패키지를 만듭니다. `DATABASE_URL`로 연결하고, 세 테이블을 `TRUNCATE ... RESTART IDENTITY CASCADE`로 비우는 함수와 회원, 게시글, 댓글을 SQL로 넣는 함수를 둡니다(docs ADR-0007). 테스트 파일에서만 씁니다. `backend/internal/testdb/testdb.go`
  - 구현 시 확인: `go test ./...`는 패키지를 병렬로 돌립니다. 테스트 DB를 쓰는 패키지가 둘 이상이 되면 서로 데이터를 지웁니다. 이 기능에서는 `internal/server` 하나만 DB를 쓰게 합니다.
- [X] T004 `api.StrictServerInterface`를 구현하는 서버 구조체를 만들고 pgx 풀을 받게 합니다. sqlc `Queries`는 첫 쿼리를 생성하는 T010에서 더합니다(쿼리 파일이 없으면 sqlc가 생성을 건너뛰어 `Queries` 타입이 없습니다). `main.go`에서 생성된 핸들러를 기존 ServeMux에 등록합니다. 핸들러 본문은 아직 501을 줍니다. 생성 코드의 요청 파라미터 오류 처리기(strict 핸들러 옵션)를 지정해, 바인딩에 실패하면 400과 계약의 `Error` JSON을 줍니다. 검증: `go build ./...` 통과, 서버를 띄워 `curl localhost:8080/posts`가 404가 아닌 응답을 줍니다. `backend/internal/server/server.go`, `backend/internal/server/posts.go`, `backend/cmd/server/main.go`
  - 구현 시 확인: 라우트를 등록한 뒤에도 스모크 테스트 "/api 요청이 Go 서버로 넘어간다"가 기본 404 본문을 받는지(T024).
  - 구현 시 확인: strict-server 생성 코드에서 파라미터 바인딩이 실패할 때의 기본 상태 코드와 본문 형식.
  - 구현 시 확인: 계약의 `servers: /api`를 생성된 핸들러가 경로 접두어로 쓰지 않는지. Go 서버는 `/posts`로 받아야 합니다(`next.config.ts` rewrite가 `/api`를 떼고 넘깁니다).
- [X] T005 [P] 서버에서 Go API를 부르는 openapi-fetch 클라이언트를 만듭니다. 기준 주소는 `API_ORIGIN`(기본 `http://localhost:8080`). `frontend/lib/api/client.ts`
- [X] T006 [P] 디자인 토큰과 루트 레이아웃을 만듭니다. `Tokens.dc.html`의 색, 글꼴, 간격 등 토큰을 `globals.css`의 `@theme`로 옮기고, 쓰지 않는 `create-next-app` 기본 스타일과 Geist 글꼴을 지웁니다. Noto Sans KR을 `next/font/google`로 불러와 기본 글꼴로 둡니다. 레이아웃은 `lang="ko"`, 문서 제목 "COMMUNITY", 시안(`Main.dc.html`)의 머리글 "COMMUNITY"를 첫 화면 링크로 둡니다. 머리글의 로그인, 회원가입 버튼 자리는 비워 둡니다(plan.md 1절). 검증: `npm run build` 통과, 첫 화면에서 머리글이 Noto Sans KR로 보입니다. `frontend/app/globals.css`, `frontend/app/layout.tsx`

**체크포인트**: 기반이 준비되어 시나리오 구현을 시작할 수 있습니다. `scripts/check.sh` exit 0.

## 3단계: CB-US-1 게시글 목록 열람 (P1) MVP

- 목표: 누구나 첫 화면에서 최신 게시글을 20개씩 보고 5페이지 단위로 페이지를 옮깁니다.
- 단독 테스트: 게시글을 미리 넣고 비로그인 상태로 첫 화면을 열어 목록 표시와 페이지 이동을 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-1 시나리오 1 (45개, 최신 20개와 6개 항목) | `backend/internal/server/posts_test.go`: `TestListPosts_FirstPage`<br>`frontend/e2e/post-list.spec.ts`: "첫 화면에 최신 게시글 20개가 보인다" | T007, T009 |
| CB-US-1 시나리오 2 (3페이지에 41~45번째) | `backend/internal/server/posts_test.go`: `TestListPosts_LastPage`<br>`frontend/e2e/post-list.spec.ts`: "3페이지를 고르면 41~45번째 게시글이 보인다" | T007, T009 |
| CB-US-1 시나리오 3 (5개 단위, 다음 묶음 이동) | `frontend/lib/pagination.test.ts`: `pageGroup`<br>`frontend/e2e/post-list.spec.ts`: "페이지 번호가 5개 단위로 보이고 다음 묶음으로 이동한다" | T008, T009 |

### 테스트

<!-- 구현보다 먼저 작성하고, 실패하는 것을 확인합니다. -->

- [X] T007 [P] [CB-US-1] `GET /posts` 핸들러 테스트를 테스트 DB에서 씁니다. `TestListPosts_FirstPage`: 게시글 45개 → 200, `items` 20개가 `createdAt` 최신순, 각 항목의 `id`, `title`, `authorNickname`, `createdAt`, `viewCount`, `commentCount`가 넣은 값과 같고 `totalPages` 3. `TestListPosts_LastPage`: `page=3` → 41~45번째 5개. 이 밖에: 삭제된 게시글(Post.deletedAt)은 빠지고 `totalPages`에도 세지 않습니다. 삭제된 댓글(Comment.deletedAt)은 `commentCount`에서 빠집니다. `page=4` → 빈 `items`. `page=0`, `page=abc` → 400이고 본문이 `Error` JSON입니다. 게시글 0개 → 빈 `items`, `totalPages` 0. `backend/internal/server/posts_test.go`
- [X] T008 [P] [CB-US-1] 페이지 묶음 계산 단위 테스트를 씁니다. `pageGroup(current, totalPages)`가 보일 페이지 번호와 이전·다음 묶음의 첫 페이지(없으면 비어 있음)를 줍니다. 경우: (1, 3) → [1,2,3], 이전과 다음 없음(화면은 두 버튼을 비활성으로 보입니다). (1, 6) → [1..5], 다음 6. (6, 6) → [6], 이전 1. (7, 12) → [6..10], 이전 1, 다음 11. (10, 3) → [1,2,3], 이전과 다음 없음, 현재 페이지 없음(마지막 페이지를 넘으면 마지막 페이지의 묶음). (100, 6) → [6], 이전과 다음 없음, 현재 페이지 없음(이전 묶음이 있어도 초과 페이지에서는 없음). (1, 0) → 빈 목록. 날짜 표시 함수 테스트도 씁니다: Asia/Seoul 기준 `MM.DD`(목록)와 `YYYY.MM.DD HH:mm`(상세), UTC 15:00 이후가 한국 날짜로 다음 날이 되는 경우 포함. `frontend/lib/pagination.test.ts`, `frontend/lib/format.test.ts`
- [X] T009 [CB-US-1] 목록 E2E를 씁니다. E2E DB를 비우고 데이터를 넣는 도우미(`docker compose exec -T db psql`로 SQL 실행, docs ADR-0007)를 함께 만듭니다. "첫 화면에 최신 게시글 20개가 보인다": 45개 → 20행, 첫 행 번호 45, 제목 옆 `[2]` 댓글 수, 댓글 없는 행은 `[n]` 없음, 작성자, `MM.DD` 작성일, 조회수. "3페이지를 고르면 41~45번째 게시글이 보인다": 페이지 3 클릭 → 주소 `?page=3`, 번호 5~1. "페이지 번호가 5개 단위로 보이고 다음 묶음으로 이동한다": 120개 → 1~5, "이전 5페이지" 비활성, "다음 5페이지" 활성. "다음 5페이지" 클릭 → 6페이지, 번호 6만 보이고 "다음 5페이지" 비활성. 이 밖에: `/?page=abc`, `/?page=2.5`, `/?page=99999999999` → 1페이지와 같은 목록. 45개에서 `/?page=10` → `ListOutOfRange.dc.html`의 문구("10페이지에는 게시글이 없어요", "게시글은 3페이지까지 있어요."), "첫 페이지로" 링크, 페이지 번호 1~3과 비활성인 이전, 다음 버튼. 0개 → `ListNoPosts.dc.html`의 문구, 페이지 이동 영역과 "로그인하고 첫 글 쓰기" 버튼 없음. 페이지 버튼은 시안의 `aria-label`("N페이지", 현재 페이지는 "N페이지, 현재 페이지"와 `aria-current="page"`, "이전 5페이지", "다음 5페이지")로 찾습니다.
  - 구현 시 확인: `getByRole`의 이름 매칭에서 "6페이지"가 "6페이지, 현재 페이지"와도 맞는지(`exact` 옵션). 기능 E2E가 같은 E2E DB를 비우므로 직렬로 실행되게 설정합니다. 검증: `npx playwright test` 출력에서 기능 E2E가 워커 하나로 돕니다. `frontend/e2e/db.ts`, `frontend/e2e/post-list.spec.ts`, `frontend/playwright.config.ts`
  - 구현 시 확인: 직렬 실행 방법(설정의 `workers` 또는 `fullyParallel`).
  - 구현 시 확인: `docker compose exec -T db psql`는 `E2E_DATABASE_URL`을 쓰지 않습니다. 도우미가 서버와 같은 DB를 쓰도록 DB 이름을 `E2E_DATABASE_URL`에서 읽습니다.

### 구현

<!-- 순서: 모델 → 서비스 → 엔드포인트 → 화면 → 통합 -->

- [X] T010 [CB-US-1] 목록 쿼리를 씁니다. 삭제되지 않은 게시글(Post.deletedAt)을 최신순(Post.createdAt, Post.id, plan.md 3절)으로 `LIMIT 20 OFFSET`, 작성자 닉네임(Member.nickname)과 삭제되지 않은 댓글 수(data-model.md "파생 값")를 함께 읽습니다. 삭제되지 않은 게시글(Post.deletedAt) 수를 세는 쿼리도 둡니다. sqlc 코드를 생성합니다. `backend/db/queries/posts.sql`, `backend/internal/db/`, `backend/internal/server/server.go`(sqlc `Queries` 연결)
- [X] T011 [CB-US-1] `ListPosts` 핸들러를 구현합니다. `page` 기본 1, 1보다 작으면 400 `Error`. `totalPages`는 data-model.md "파생 값". 검증: T007 통과. `backend/internal/server/posts.go`
  - 구현 시 확인: 계약의 `page` `default: 1`, `minimum: 1`을 생성 코드가 적용하는지. 하지 않으면 핸들러에서 처리합니다.
  - 구현 시 확인: 아주 큰 `page`에서 `OFFSET (page-1)*20` 계산이 넘치지 않는지(sqlc 파라미터 타입).
- [X] T012 [P] [CB-US-1] 페이지 묶음 계산과 날짜 표시 함수를 구현합니다. 날짜는 Asia/Seoul 기준 `MM.DD`(목록)와 `YYYY.MM.DD HH:mm`(상세). 검증: T008 통과. `frontend/lib/pagination.ts`, `frontend/lib/format.ts`
- [X] T013 [CB-US-1] 첫 화면 목록을 만듭니다. Server Component에서 `searchParams.page`를 읽어(안전한 양의 정수가 아니면 1, plan.md 3절 "페이지") `GET /posts`를 부르고, 디자인 시안(`Main.dc.html`)대로 번호, 제목과 `[댓글 수]`(0개면 없음), 작성자, 작성일, 조회 열의 표를 그립니다. 검색, 정렬, 글쓰기 자리는 비워 둡니다(plan.md 1절). 제목은 `/posts/{id}` 링크이고 `prefetch={false}`. 하단에 페이지 이동 영역(`pageGroup` 사용, 페이지 링크는 `/?page=N`, 이전과 다음 묶음이 없으면 버튼 비활성, 시안의 `aria-label` "N페이지", 현재 페이지는 "N페이지, 현재 페이지"와 `aria-current="page"`)을 둡니다. 게시글이 없으면 `ListNoPosts.dc.html`, 마지막 페이지를 넘으면 `ListOutOfRange.dc.html`대로 그립니다(문구는 plan.md 3절 "빈 화면과 문구"). `frontend/app/page.tsx`, `frontend/app/pagination.tsx`
  - 구현 시 확인: `next.config.ts`에 `cacheComponents: true`가 켜져 있습니다. 요청마다 바뀌는 데이터를 읽는 Server Component에 필요한 처리(`Suspense` 경계 등)를 `frontend/node_modules/next/dist/docs/`에서 확인합니다.
  - 구현 시 확인: `partialPrefetching: true`에서 `prefetch={false}` 링크가 상세 데이터를 미리 부르지 않는지(조회수가 오르지 않는지). T016에서 확인합니다.
- [X] T014 [CB-US-1] T009 E2E를 통과시키고 `scripts/check.sh`를 실행합니다.

**체크포인트**: CB-US-1이 "완료 정의 > 시나리오"를 모두 충족합니다.

## 4단계: CB-US-2 게시글 상세 열람 (P1)

- 목표: 누구나 게시글을 골라 제목, 작성자, 작성일시, 조회수, 본문을 보고, 볼 때마다 조회수가 1 오릅니다.
- 단독 테스트: 게시글 하나를 미리 넣고 비로그인 상태로 상세에 들어가 표시 항목과 조회수 증가를 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-2 시나리오 1 (조회수 10 → 11, 표시 항목) | `backend/internal/server/posts_test.go`: `TestGetPost_IncrementsViewCount`<br>`frontend/e2e/post-detail.spec.ts`: "상세에 들어가면 항목이 보이고 조회수가 1 오른다" | T015, T016 |
| CB-US-2 시나리오 2 ("수정됨" 표시) | `backend/internal/server/posts_test.go`: `TestGetPost_Edited`<br>`frontend/e2e/post-detail.spec.ts`: "수정된 게시글에 수정됨이 보인다" | T015, T016 |

### 테스트

- [X] T015 [P] [CB-US-2] `GET /posts/{postId}` 핸들러 테스트를 테스트 DB에서 씁니다. `TestGetPost_IncrementsViewCount`: 조회수(Post.viewCount) 10인 게시글 → 200, `title`, `body`, `authorNickname`, `createdAt`이 넣은 값과 같고 응답 `viewCount` 11, DB 값도 11. `TestGetPost_ConcurrentViews`: 조회수 0인 새 게시글을 동시에 10번 요청하면 DB 값이 10입니다. `TestGetPost_Edited`: Post.updatedAt이 있으면 응답 `updatedAt`이 그 값과 같고, 없으면 `updatedAt`이 응답에 없습니다. 이 밖에: 삭제된 게시글(Post.deletedAt) → 404이고 조회수가 오르지 않습니다. 없는 ID → 404. 정수가 아닌 ID(`abc`) → 400이고 본문이 `Error` JSON입니다. `backend/internal/server/posts_test.go`
- [X] T016 [CB-US-2] 상세 E2E를 씁니다(T009의 DB 도우미 사용). "상세에 들어가면 항목이 보이고 조회수가 1 오른다": 조회수 10인 게시글로 목록에서 제목 클릭 → 주소 `/posts/{id}`, 제목, 작성자, `YYYY.MM.DD HH:mm` 작성일시, 본문, "조회 11". 목록을 연 것만으로는 DB 조회수가 10 그대로입니다. "수정된 게시글에 수정됨이 보인다": Post.updatedAt이 있는 게시글은 "수정됨"과 한국 시간 `YYYY.MM.DD HH:mm` 수정 시각이 보이고, 없는 게시글은 보이지 않습니다. "삭제된 게시글은 열 수 없다": 삭제된 게시글, 없는 번호, `/posts/abc`, `/posts/99999999999999999999` → `DetailNotFound.dc.html`의 문구("게시글을 찾을 수 없어요")와 "목록으로" 링크. `frontend/e2e/post-detail.spec.ts`

### 구현

- [X] T017 [CB-US-2] 상세 쿼리를 씁니다. 삭제되지 않은 게시글(Post.deletedAt)의 조회수(Post.viewCount)를 1 올리고 올린 값과 작성자 닉네임(Member.nickname), 수정 시각(Post.updatedAt)을 한 문장으로 돌려줍니다(`UPDATE ... RETURNING`, plan.md 3절 "조회수 증가"). sqlc 코드를 생성합니다. `backend/db/queries/posts.sql`, `backend/internal/db/`
- [X] T018 [CB-US-2] `GetPost` 핸들러를 구현합니다. 행이 없으면 404 `Error`. `updatedAt`은 Post.updatedAt이 있을 때만 담습니다. 검증: T015 통과. `backend/internal/server/posts.go`
- [X] T019 [CB-US-2] 상세 화면을 만듭니다. Server Component에서 `postId`가 안전한 양의 정수(plan.md 3절 "삭제된 게시글")가 아니면 API를 부르지 않고 `notFound()`. 정수면 `GET /posts/{postId}`를 부르고, 404면 `notFound()`. API는 요청 하나에 한 번만 부릅니다(`generateMetadata` 등에서 다시 부르지 않습니다). 디자인 시안(`DetailVisitor.dc.html`)대로 "목록으로"(`/`), 제목, 작성자, 작성일시, 조회 N, 본문(줄바꿈 유지), 본문 아래 "수정됨"과 수정 시각을 그립니다. 수정·삭제 버튼과 댓글 영역은 만들지 않습니다(plan.md 1절). 찾을 수 없는 게시글 화면은 `DetailNotFound.dc.html`대로 `not-found.tsx`에 만듭니다. `frontend/app/posts/[postId]/page.tsx`, `frontend/app/posts/[postId]/not-found.tsx`
  - 구현 시 확인: `cacheComponents: true`에서 상세가 캐시되지 않고 요청마다 API를 한 번만 부르는지. T016의 조회수 검증으로 확인합니다.
- [X] T020 [CB-US-2] T016 E2E를 통과시키고 `scripts/check.sh`를 실행합니다.

**체크포인트**: CB-US-2가 "완료 정의 > 시나리오"를 모두 충족합니다.

## 5단계: 마무리

- [X] T021 quickstart.md의 시나리오와 자동 검증을 실행하고 결과를 `progress.md`에 남깁니다.
- [X] T022 docs ADR-0006의 확인 방법을 실행합니다: `github.com/oapi-codegen/runtime`을 import하는 파일이 `*.gen.go`뿐입니다. 생성 코드가 이 모듈을 import하면 `docs/tech-stack.md`의 버전 칸을 `backend/go.mod`의 버전으로 바꾸고, import하지 않으면 사용자에게 보고합니다(ADR-0006은 그때 `rejected`로 바꾸게 되어 있습니다). `docs/tech-stack.md`
- [X] T023 docs ADR-0007의 확인 방법을 실행합니다: 테스트 파일과 `backend/internal/testdb/` 밖의 `backend/` 코드에서 pgx로 SQL 문자열을 직접 실행하는 곳이 없습니다.
- [X] T024 세팅 확인용 스모크 테스트 두 개를 확인합니다. "빈 화면이 뜬다"가 목록 화면에서도 맞는지 보고, 맞지 않으면 기능 E2E로 대체되었음을 적고 고칩니다. "/api 요청이 Go 서버로 넘어간다"가 라우트 등록 뒤에도 기본 404 본문을 받는지 봅니다. `frontend/e2e/smoke.spec.ts`

## 의존성과 실행 순서

- 준비 → 기반 → CB-US-1 → CB-US-2 → 마무리
- 시나리오 사이 의존성: CB-US-2의 E2E는 목록에서 상세로 들어가므로 CB-US-1의 목록 화면과 E2E DB 도우미(T009)를 씁니다. 백엔드 테스트와 구현은 CB-US-1과 독립입니다.
- 시나리오 안에서: 테스트 → 모델 → 서비스 → 엔드포인트 → 화면 → 통합
- T001 → T002(생성된 서버 인터페이스) → T003, T004. T005, T006은 T002 뒤 병렬. sqlc 생성은 T010에서 처음 합니다(마이그레이션 T001을 스키마로 읽습니다).

## 완료 정의

<!-- 완료는 이 목록으로만 판정합니다. 각 항목은 실행한 명령과 출력(또는 그 요약과 exit code)을 증거로 남깁니다. "통과했다"는 말만으로는 완료로 보지 않습니다. -->

### 시나리오

- [X] 수용 시나리오마다 검증하는 테스트가 있고, 모두 통과합니다
- [X] 이 시나리오 단계의 작업이 모두 체크되어 있습니다
- [X] quickstart.md의 해당 시나리오를 실행해 기대 결과를 확인했습니다

### 기능

- [X] 모든 시나리오가 "완료 정의 > 시나리오"를 충족합니다
- [X] quickstart.md의 자동 검증 명령 `scripts/check.sh`가 exit code 0으로 끝납니다
- [X] docs ADR-0004: `scripts/check.sh`의 "생성 코드가 원본(계약, SQL)과 맞는지 확인" 단계가 통과합니다(다시 생성해도 변경 없음)
- [X] docs ADR-0006: `oapi-codegen/runtime`을 import하는 파일이 `*.gen.go`뿐이고, `backend/go.mod`의 직접 의존성 중 `docs/tech-stack.md`에 없는 것이 없습니다(T022)
- [X] docs ADR-0007: 애플리케이션 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다(T023)
- [X] 코드 리뷰의 발견 사항을 처리하고 progress.md에 남겼습니다
- [X] QA가 통과를 보고했습니다
- [X] 사용자가 완료를 확인했습니다
