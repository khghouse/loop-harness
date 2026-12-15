# 작업: 댓글

- 입력: plan.md, data-model.md, quickstart.md, ../spec.md, ../contracts/

## 형식

`- [ ] T001 [P] [<PREFIX>-US-N] 설명과 파일 경로`

- `[P]`: 다른 파일을 다루고 앞선 작업에 의존하지 않아 병렬로 할 수 있습니다.
- `[<PREFIX>-US-N]`: 이 작업이 속한 시나리오. 시나리오 단계의 작업에만 붙입니다.
- 필드 제약을 구현하는 작업은 `data-model.md`의 `<엔티티>.<필드>`를 적습니다.

## 1단계: 준비

- [ ] T001 계약에서 코드를 다시 생성합니다. 계약(`comments.yaml` 새 파일, `openapi.yaml`의 두 경로, `common.yaml` 설명)은 PM이 고쳤습니다. 새 리소스 파일이므로 `generate.go`에 `comments.gen.go` 모델 생성 줄을, `server.cfg.yaml`의 `import-mapping`에 `./comments.yaml: "-"`를 더합니다(두 파일의 주석대로). 생성하면 `api.StrictServerInterface`에 `ListComments`, `CreateComment`, `DeleteComment`가 생겨 `internal/server`가 컴파일되지 않으므로, 같은 작업에서 `comments.go`에 오류(`not implemented`)만 돌려주는 세 자리를 둡니다(T008, T014에서 구현). 검증: `go vet ./...` 통과, `frontend/lib/api/schema.gen.ts`에 `listComments`, `createComment`, `deleteComment`, `CommentList`가 있고 기존 테스트가 그대로 통과합니다. `backend/internal/api/generate.go`, `backend/internal/api/server.cfg.yaml`, `backend/internal/api/*.gen.go`, `backend/internal/server/comments.go`, `frontend/lib/api/schema.gen.ts`
  - 구현 시 확인: PM이 scratchpad에서 같은 계약과 설정 변경으로 생성해 `go vet ./internal/api/` 통과와 openapi-typescript 생성을 봤습니다.
- [ ] T002 운영 로그 테이블 마이그레이션을 씁니다. data-model.md AdminLog.id, AdminLog.adminId, AdminLog.action, AdminLog.commentId, AdminLog.createdAt의 제약대로 `admin_logs`를 만들고, Down은 테이블을 지웁니다. 테스트와 E2E의 DB 비우기(`backend/internal/testdb` `Reset`, `frontend/e2e/db.ts` `resetDb`)의 `TRUNCATE ... CASCADE`는 `members`를 참조하는 새 테이블도 비웁니다. 목록에 `admin_logs`를 적어 드러내 둡니다. 검증: goose `up`, `down`, `up`이 테스트 DB에서 통과합니다. `backend/db/migrations/00003_create_admin_logs.sql`, `backend/internal/testdb/testdb.go`, `frontend/e2e/db.ts`

## 2단계: 기반

- [ ] T003 세션의 회원을 읽는 쿼리에 Member.role을 더하고 sqlc로 생성합니다. 기존 호출부(`currentMember`와 그 호출)는 바꾸지 않아도 컴파일되고 동작이 같습니다. 검증: 기존 백엔드 테스트 통과. `backend/db/queries/sessions.sql`, `backend/internal/db/`
- [ ] T004 [P] 테스트 데이터 도우미를 더합니다. 백엔드: 관리자 회원 넣기, 작성자와 `created_at`을 정해 댓글 넣기, 운영 로그 행 읽기(필요한 만큼). E2E: `insertMember`처럼 로그인할 수 있는 관리자 넣기(`role = 'admin'`), 작성자와 `created_at`을 정해 댓글 넣기, 댓글 하나를 삭제됨으로 바꾸기(T012), 게시글의 삭제되지 않은 댓글 수 읽기, 운영 로그 읽기. 기존 `addComments`는 그대로 둡니다(post-reading 테스트가 씁니다). 검증: 기존 테스트 통과. `backend/internal/testdb/`, `frontend/e2e/db.ts`

**체크포인트**: 기반이 준비되어 시나리오 구현을 시작할 수 있습니다. `scripts/check.sh` exit 0.

## 3단계: CB-US-6 댓글 작성과 열람 (P2)

- 목표: 누구나 상세에서 댓글 전체를 오래된 순으로 봅니다. 회원은 입력창에서 댓글을 등록하고, 방문자는 로그인 화면으로 갔다가 상세로 돌아옵니다.
- 단독 테스트: 게시글 하나를 넣고 회원으로 댓글을 등록한 뒤, 방문자로 목록 순서와 개수를 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-6 시나리오 1 (등록하면 맨 아래, 댓글 수 +1) | `backend/internal/server/comments_test.go`: `TestCreateComment_Success`<br>`frontend/e2e/comments.spec.ts`: "댓글을 등록하면 목록 맨 아래에 보이고 댓글 수가 1 는다" | T005, T006 |
| CB-US-6 시나리오 2 (30개를 나눔 없이 오래된 순) | `backend/internal/server/comments_test.go`: `TestListComments_Order`<br>`frontend/e2e/comments.spec.ts`: "방문자는 댓글 30개를 오래된 순으로 모두 본다" | T005, T006 |
| CB-US-6 시나리오 3 (501자나 빈 입력은 등록 안 됨) | `backend/internal/server/comments_test.go`: `TestCreateComment_InvalidInput`<br>`frontend/e2e/comments.spec.ts`: "비었거나 공백만 있는 댓글은 등록되지 않고 500자를 넘겨 입력할 수 없다" | T005, T006 |
| CB-US-6 시나리오 4 (방문자는 로그인 화면으로) | `backend/internal/server/comments_test.go`: `TestCreateComment_Unauthenticated`<br>`frontend/e2e/comments.spec.ts`: "방문자가 댓글을 쓰려 하면 로그인 화면으로 가고 로그인하면 상세로 돌아온다" | T005, T006 |

### 테스트

<!-- 구현보다 먼저 작성하고, 실패하는 것을 확인합니다. -->

- [ ] T005 [P] [CB-US-6] 댓글 목록과 작성 핸들러 테스트를 테스트 DB에서 씁니다. `POST` 요청에는 `Origin: <APP_ORIGIN>`과 `testdb.InsertSession`으로 만든 세션 쿠키를 답니다.
  - `TestListComments_Order`: 댓글 30개를 `created_at`이 섞인 순서로 넣고(같은 시각 둘 포함), 삭제된 댓글 하나와 다른 게시글의 댓글 하나를 더 넣음 → `GET /posts/{id}/comments` 200, `items` 30개가 Comment.createdAt 오름차순, 같으면 Comment.id 오름차순(data-model.md Comment "열람 순서"). 항목은 `authorNickname`, `body`, `createdAt`이 DB와 같고, 쿠키 없이는 모두 `canDelete` `false`. 게시글의 조회수는 그대로입니다. 없는 게시글, 삭제된 게시글 → 404. 정수가 아닌 `postId` → 400.
  - `TestListComments_CanDelete`: 회원 A, B와 관리자의 댓글을 넣음 → A의 쿠키로는 A의 댓글만 `true`, 관리자 쿠키로는 모두 `true`, 만료된 세션은 모두 `false`(data-model.md "계산 값").
  - `TestCreateComment_Success`: 기존 댓글이 있는 게시글에 본문 `"\n 첫 줄\n둘째 줄 "` → 201, `items` 마지막이 새 댓글이고 본문은 보낸 그대로(Comment.body), `canDelete` `true`. DB의 그 댓글은 작성자가 세션의 회원(Comment.authorId), `deleted_at` 없음. 이어서 `GET /posts`의 그 게시글 `commentCount`가 1 늘었습니다. 관리자 세션으로도 201(CB-D-004). 500자, 이모지가 섞인 500자(코드 포인트 500, UTF-16 길이 500 초과)도 201.
  - `TestCreateComment_InvalidInput`: 표 기반으로 빈 값, 공백만(`"  "`, `"\t\n"`, 전각 공백 `"　"`), 501자 → 400과 `fields`의 `body` `invalid`(CB-D-023). 댓글 수 그대로.
  - `TestCreateComment_Unauthenticated`: 쿠키 없음, 없는 세션, 만료된 세션 → 401, 틀린 입력값이어도 401(로그인 확인이 먼저, plan.md 3절 "검사 순서와 응답"). `Origin` 없음 → 403.
  - `TestCreateComment_PostNotFound`: 없는 게시글, 삭제된 게시글 → 로그인했고 입력이 맞으면 404이고 댓글이 생기지 않음. 입력이 틀리면 400(입력값 검사가 게시글 확인보다 먼저).
  - 오류 응답은 상태 코드와 `Error` JSON, `fields`의 `field`와 `reason`만 봅니다(`backend/AGENTS.md`). `backend/internal/server/comments_test.go`
- [ ] T006 [CB-US-6] 댓글 작성과 열람 E2E를 씁니다(`frontend/e2e/auth.ts`의 `logIn`, T004의 도우미). 게시글은 E2E DB에 넣고, 첫 상세 화면은 목록에서 그 제목을 눌러 엽니다. 요소는 역할과 이름(제목 "댓글 N", 레이블 "댓글 입력", 버튼 "등록", "<닉네임> 님의 댓글 삭제")으로 찾습니다.
  - "댓글을 등록하면 목록 맨 아래에 보이고 댓글 수가 1 는다": 댓글 2개가 있는 게시글. 회원으로 로그인 → 목록에서 제목 클릭 → "댓글 2", 조회수 확인. 줄바꿈이 든 댓글을 넣어 "등록" → 목록 마지막 항목이 그 닉네임과 두 줄 본문, 제목 "댓글 3", 입력창 비고 "0 / 500", 조회수 그대로(상세를 다시 부르지 않음, plan.md 3절 "응답에 댓글 전체"). 그 댓글에만 삭제 버튼. "목록으로" 클릭 → 그 게시글 제목 옆 `[3]`. `page.goBack()`으로 상세에 돌아오면 "댓글 3"이고 방금 쓴 댓글이 맨 아래, 조회수 그대로. 다시 `page.goBack()`해도 목록의 `[3]`(plan.md 3절 "목록의 댓글 수").
  - "방문자는 댓글 30개를 오래된 순으로 모두 본다": 댓글 30개(작성 시각 순서가 넣은 순서와 다르게) → 방문자로 상세 → "댓글 30", 항목 30개가 오래된 순이고 페이지 이동이 없음, 삭제 버튼 없음. 댓글 0개인 게시글 → "댓글 0", 목록(`list`) 없음.
  - "비었거나 공백만 있는 댓글은 등록되지 않고 500자를 넘겨 입력할 수 없다": 빈 채 "등록", 띄어쓰기와 줄바꿈만 넣고 "등록" → 댓글 수와 DB의 댓글 수 그대로, 입력창에 포커스. 501자 `fill` → 입력창 값 500자, "500 / 500". 이모지 500개 → 값이 이모지 500개. 그 상태로 "등록" → 등록됨. 한 글자씩 입력하면 글자 수가 바로 바뀝니다(CB-FR-026).
  - "방문자가 댓글을 쓰려 하면 로그인 화면으로 가고 로그인하면 상세로 돌아온다": 방문자로 상세 → 입력창 자리의 링크(plan.md 3절 "시안의 제안 문구")를 누름 → 주소 `/login?next=%2Fposts%2F<id>`. 뒤로 가서 "등록" 링크도 같음. 로그인 화면에서 로그인 → 주소 `/posts/<id>`, 머리글 "<닉네임> 님", 입력창 보임(CB-FR-037).
  - 이 밖에: 상세를 연 뒤 DB에서 그 회원의 세션을 지우고 "등록" → 주소 `/login?next=%2Fposts%2F<id>`(plan.md 3절 "작성 중 세션 만료"). "등록"을 누른 뒤 응답 전까지 버튼이 비활성(`page.route`로 `/api/posts/*/comments` 응답을 늦춰 확인). `page.route`로 `POST`가 500을 주게 하면 입력이 그대로이고 버튼이 다시 켜짐(plan.md 3절 "예상하지 못한 등록 응답").
  - `frontend/e2e/comments.spec.ts`

### 구현

<!-- 순서: 모델 → 서비스 → 엔드포인트 → 화면 → 통합 -->

- [ ] T007 [CB-US-6] 댓글 쿼리를 씁니다. 목록: 게시글의 삭제되지 않은 댓글을 작성자 닉네임, 작성자 ID와 함께 data-model.md Comment "열람 순서"로 읽습니다. 게시글 확인: 삭제되지 않은 게시글이 있는지. 넣기: 삭제되지 않은 게시글일 때만 Comment.postId, Comment.authorId, Comment.body를 넣고 `id`를 돌려줍니다(게시글이 없으면 행 없음, plan.md 3절 "검사 순서와 응답"). sqlc로 생성합니다. `backend/db/queries/comments.sql`, `backend/internal/db/`
- [ ] T008 [CB-US-6] `ListComments`, `CreateComment` 핸들러를 구현합니다. 목록은 게시글 확인(404) 뒤 읽고, 세션의 회원(없어도 됨)으로 `canDelete`를 정합니다(data-model.md "계산 값"). 작성은 로그인(401) → data-model.md Comment.body 검사(400 `fields`, 비어 있음은 앞뒤 공백을 지워 판정, 길이는 코드 포인트) → 넣기(행이 없으면 404) → 목록을 읽어 201. 검사와 `canDelete` 판정은 이 파일에 둡니다(plan.md 3절 "검사 코드의 위치"). 검증: T005 통과. `backend/internal/server/comments.go`
  - 구현 시 확인: `strings.TrimSpace`가 전각 공백(U+3000)을 공백으로 다루는지(T005가 요구합니다). post-writing의 `validatePost`와 같은 방식입니다.
- [ ] T009 [CB-US-6] 상세 화면에 댓글 영역을 더합니다. `page.tsx`는 게시글을 읽은 뒤 쿠키를 실어 댓글과 로그인 여부(`getMe`)를 읽어 넘깁니다(plan.md 3절 "상세 화면의 데이터"). "수정, 삭제 버튼과 댓글 영역은 다른 기능에서 만든다" 주석에서 댓글 영역을 뺍니다. 댓글 영역(Client Component)은 시안(`DetailMember.dc.html`, `DetailVisitor.dc.html`의 `<section aria-labelledby="c-title">`)대로 제목, 목록, 입력 폼을 그리고(plan.md 3절 "댓글 영역의 구성"), 입력은 `countChars`, `limitChars`, `formatCount`로 세고 자릅니다(data-model.md "화면의 입력값", `maxlength` 없음). "등록"은 등록 중 버튼을 끄고 `browserApi`로 `POST`를 불러, 201이면 응답으로 목록을 바꾸고 입력을 비우며, 400이면 입력창 포커스, 401이면 로그인 주소로, 그 밖에는 입력을 두고 버튼을 다시 켭니다(plan.md 3절 "등록", "등록되지 않는 입력", "작성 중 세션 만료", "예상하지 못한 등록 응답"). 방문자에게는 입력창과 버튼 자리에 로그인 링크를 둡니다(plan.md 3절 "방문자의 입력창"). 등록 뒤 목록의 `[n]`이 바뀌게 하되 상세 API를 다시 부르지 않습니다(plan.md 3절 "목록의 댓글 수"). 문구, `label`, `id`, `aria-*`, `placeholder`는 시안을 따르고, 시안 값이 토큰에 없으면 `@theme`에 더합니다(`frontend/AGENTS.md`). `frontend/app/posts/[postId]/page.tsx`, `frontend/app/posts/[postId]/comments.tsx`, `frontend/app/globals.css`(필요하면)
  - 구현 시 확인: 한글 입력(IME) 조합 중에 값을 잘라도 조합이 깨지지 않는지 브라우저에서 직접 확인합니다(post-writing과 같은 자르기).
  - 구현 시 확인: `router.refresh()` 없이, 상세 API를 다시 부르지 않고 목록의 `[n]`을 바꾸는 방법이 Next.js 16 클라이언트 캐시(`cacheComponents`)에서 실제로 되는지 확인합니다. 안 되면 PM에게 올립니다.
  - 구현 시 확인: 게시글을 읽은 뒤 댓글 API가 404인 경우(그사이 게시글 삭제)는 E2E로 재현하기 어려워 테스트하지 않습니다. 코드에서 찾을 수 없음 화면으로 가는지만 확인합니다.
- [ ] T010 [CB-US-6] T006 E2E를 통과시키고 `scripts/check.sh`를 실행합니다.

**체크포인트**: CB-US-6이 "완료 정의 > 시나리오"를 모두 충족합니다.

## 4단계: CB-US-9 댓글 삭제 (P2)

- 목표: 댓글 작성자 본인과 관리자가 확인 팝업을 거쳐 댓글을 지웁니다. 관리자가 남의 댓글을 지우면 운영 로그가 남습니다.
- 단독 테스트: 작성자가 다른 댓글 두 개를 넣고 각 계정과 관리자 계정으로 삭제 버튼과 결과를 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-9 시나리오 1 (자기 댓글 삭제, 댓글 수 -1) | `backend/internal/server/comments_test.go`: `TestDeleteComment_Author`<br>`frontend/e2e/comments.spec.ts`: "자기 댓글을 삭제하고 확인하면 사라지고 댓글 수가 1 준다" | T011, T012 |
| CB-US-9 시나리오 2 (남의 댓글에는 삭제 버튼 없음) | `backend/internal/server/comments_test.go`: `TestListComments_CanDelete`, `TestDeleteComment_Forbidden`<br>`frontend/e2e/comments.spec.ts`: "일반 회원에게는 남의 댓글 삭제 버튼이 보이지 않는다" | T005, T011, T012 |
| CB-US-9 시나리오 3 (관리자 삭제, 운영 로그) | `backend/internal/server/comments_test.go`: `TestDeleteComment_Admin`<br>`frontend/e2e/comments.spec.ts`: "관리자가 남의 댓글을 삭제하면 사라지고 운영 로그가 남는다" | T011, T012 |

### 테스트

- [ ] T011 [P] [CB-US-9] 댓글 삭제 핸들러 테스트를 씁니다. 요청에는 `Origin`과 세션 쿠키를 답니다.
  - `TestDeleteComment_Author`: 회원 A의 댓글과 B의 댓글 → A의 쿠키로 A의 댓글 `DELETE` → 200, `items`에 그 댓글이 없고 B의 댓글은 있음. DB의 그 행은 남아 있고 `deleted_at`이 있음(Comment.deletedAt, CB-FR-040). `admin_logs` 행 없음. 같은 댓글을 다시 지우면 404. `GET /posts`의 `commentCount`가 1 줄었습니다.
  - `TestDeleteComment_Forbidden`: A의 쿠키로 B의 댓글 → 403이고 `deleted_at` 그대로.
  - `TestDeleteComment_Admin`: 관리자 쿠키로 A의 댓글 → 200, `admin_logs`에 한 행(AdminLog.adminId가 관리자, AdminLog.action `delete_comment`, AdminLog.commentId가 그 댓글). 관리자가 자기 댓글을 지우면 200이고 `admin_logs` 행이 늘지 않음(CB-D-024).
  - `TestDeleteComment_NotFound`: 없는 댓글, 삭제된 게시글의 댓글 → 404.
  - `TestDeleteComment_Unauthenticated`: 쿠키 없음, 만료된 세션 → 401. `Origin` 없음 → 403. 각 경우 `deleted_at` 그대로.
  - `backend/internal/server/comments_test.go`
- [ ] T012 [CB-US-9] 댓글 삭제 E2E를 씁니다. 회원 A, B와 관리자, A가 쓴 게시글 하나와 A, B, 관리자의 댓글을 넣고, 상세는 목록에서 제목을 눌러 엽니다.
  - "자기 댓글을 삭제하고 확인하면 사라지고 댓글 수가 1 준다": A로 로그인 → A의 댓글 "삭제" → `alertdialog` "댓글을 삭제할까요?", 설명 "삭제한 댓글은 되돌릴 수 없어요.", 포커스는 "취소". "취소" → 팝업 닫힘, 댓글 그대로, 포커스가 누른 삭제 버튼. 다시 "삭제" → Esc → 같음. 다시 "삭제" → 팝업의 "삭제" → 그 댓글 없음, 제목 "댓글 N-1", 포커스가 제목, 조회수 그대로. DB의 그 댓글 `deleted_at` 있음, 운영 로그 없음. "목록으로" → `[N-1]`.
  - "일반 회원에게는 남의 댓글 삭제 버튼이 보이지 않는다": A로 로그인 → B와 관리자의 댓글에는 삭제 버튼이 없고 A의 댓글에만 있음. 방문자에게는 하나도 없음.
  - "관리자가 남의 댓글을 삭제하면 사라지고 운영 로그가 남는다": 관리자로 로그인 → 모든 댓글에 삭제 버튼. B의 댓글 "삭제" → 확정 → 사라지고 댓글 수 -1. 운영 로그에 관리자, `delete_comment`, 그 댓글 ID 한 행. 관리자 자기 댓글을 지우면 운영 로그 행이 늘지 않음.
  - 이 밖에: 팝업을 연 뒤 DB에서 그 댓글을 지우고 확정 → 팝업 닫힘, 그 댓글이 목록에서 빠짐(404, plan.md 3절 "삭제 결과"). 확정 뒤 응답 전까지 팝업 버튼이 비활성. 팝업을 연 뒤 DB에서 그 회원의 세션을 지우고 확정 → 주소 `/login?next=%2Fposts%2F<id>`. `page.route`로 `DELETE`가 500을 주게 하면 팝업이 닫히고 목록과 댓글 수 그대로(plan.md 3절 "삭제 결과").
  - `frontend/e2e/comments.spec.ts`

### 구현

- [ ] T013 [CB-US-9] 삭제 쿼리를 씁니다. 하나 읽기: 삭제되지 않은 게시글의 삭제되지 않은 댓글의 `post_id`, `author_id`(없으면 행 없음). 삭제와 운영 로그: 삭제되지 않은 댓글에 Comment.deletedAt을 기록하고, 로그를 남겨야 하면(인자) 같은 쿼리 안에서 지운 행에 대해서만 AdminLog 한 행(AdminLog.adminId, AdminLog.action `delete_comment`, AdminLog.commentId)을 넣습니다(writable CTE, plan.md 3절 "삭제와 운영 로그"). 지운 행 수를 돌려줍니다. sqlc로 생성합니다. `backend/db/queries/comments.sql`, `backend/internal/db/`
- [ ] T014 [CB-US-9] `DeleteComment` 핸들러를 구현합니다. 로그인(401) → 하나 읽기(404) → 권한(작성자 본인이 아니고 관리자도 아니면 403) → 삭제(로그는 관리자이고 작성자가 아닐 때, data-model.md AdminLog "기록 조건", 지운 행이 없으면 404) → 그 게시글의 목록을 읽어 200. 검증: T011 통과. `backend/internal/server/comments.go`
- [ ] T015 [CB-US-9] 댓글 영역에 삭제를 더합니다. `canDelete`인 댓글에만 시안의 "삭제" 버튼(`aria-label` "<닉네임> 님의 댓글 삭제")을 두고, 누르면 `ModalDeleteComment.dc.html`의 모달 팝업을 엽니다(문구는 plan.md 3절 "시안의 제안 문구", `role`, `aria-*`는 시안 그대로, 기본 포커스 "취소"). "취소"와 Esc, 확정 결과(200, 404, 401, 그 밖)는 plan.md 3절 "삭제 버튼과 팝업", "삭제 결과"대로입니다. 삭제 뒤 목록의 `[n]`도 등록과 같이 바뀌어야 합니다(plan.md 3절 "목록의 댓글 수"). `frontend/app/posts/[postId]/comments.tsx`, 팝업을 파일로 나누면 같은 폴더
  - 구현 시 확인: 제목 "댓글 N"이 포커스를 받으려면 `tabIndex={-1}`이 필요합니다. 시안의 `id`, `aria-labelledby`는 빼지 않습니다.
- [ ] T016 [CB-US-9] T012 E2E를 통과시키고 `scripts/check.sh`를 실행합니다.

**체크포인트**: CB-US-9가 "완료 정의 > 시나리오"를 모두 충족합니다.

## 5단계: 마무리

- [ ] T017 quickstart.md의 시나리오와 자동 검증을 실행하고 결과를 `progress.md`에 남깁니다.
- [ ] T018 docs ADR-0006의 확인 방법을 다시 실행합니다: `oapi-codegen/runtime`을 import하는 파일은 `*.gen.go`뿐입니다.
- [ ] T019 docs ADR-0007의 확인 방법을 실행합니다: 테스트 파일과 `backend/internal/testdb/` 밖의 `backend/` 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다.
- [ ] T020 인증 정보와 작성 내용 확인: 프론트엔드 코드가 세션 ID, 회원 역할, 작성 중인 댓글을 브라우저 저장소(`localStorage`, `sessionStorage`, `document.cookie`)에 두지 않습니다(`docs/tech-stack.md` 기술 제약).

## 의존성과 실행 순서

- 준비 → 기반 → CB-US-6 → CB-US-9 → 마무리
- T001, T002 → T003, T004(병렬). T005, T006은 T004 뒤.
- CB-US-6 구현: T005, T007 → T008. T008 → T009 → T010.
- CB-US-9는 CB-US-6의 쿼리(목록), 핸들러의 목록 응답, 댓글 영역을 씁니다. T011, T013 → T014. T014, T009 → T015 → T016.
- 시나리오 안에서: 테스트 → 모델 → 서비스 → 엔드포인트 → 화면 → 통합

## 완료 정의

<!-- 완료는 이 목록으로만 판정합니다. 각 항목은 실행한 명령과 출력(또는 그 요약과 exit code)을 증거로 남깁니다. "통과했다"는 말만으로는 완료로 보지 않습니다. -->

### 시나리오

- [ ] 수용 시나리오마다 검증하는 테스트가 있고, 모두 통과합니다
- [ ] 이 시나리오 단계의 작업이 모두 체크되어 있습니다
- [ ] quickstart.md의 해당 시나리오를 실행해 기대 결과를 확인했습니다

### 기능

- [ ] 모든 시나리오가 "완료 정의 > 시나리오"를 충족합니다
- [ ] quickstart.md의 자동 검증 명령 `scripts/check.sh`가 exit code 0으로 끝납니다
- [ ] docs ADR-0002: 마이그레이션 00003이 goose `up`, `down`, `up`으로 통과합니다(T002)
- [ ] docs ADR-0004: `scripts/check.sh`의 "생성 코드가 원본(계약, SQL)과 맞는지 확인" 단계가 통과합니다(다시 생성해도 변경 없음)
- [ ] docs ADR-0006: `oapi-codegen/runtime`을 import하는 파일이 `*.gen.go`뿐입니다(T018)
- [ ] docs ADR-0007: 애플리케이션 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다(T019)
- [ ] docs ADR-0003, `docs/tech-stack.md`: 인증 정보가 `HttpOnly` 쿠키로만 오가고, 화면이 세션 ID와 작성 중인 댓글을 브라우저 저장소에 두지 않습니다(T020)
- [ ] 코드 리뷰의 발견 사항을 처리하고 progress.md에 남겼습니다
- [ ] QA가 통과를 보고했습니다
- [ ] 사용자가 완료를 확인했습니다
