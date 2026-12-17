# 작업: 게시글 관리

- 입력: plan.md, data-model.md, quickstart.md, ../spec.md, ../contracts/

## 형식

`- [ ] T001 [P] [<PREFIX>-US-N] 설명과 파일 경로`

- `[P]`: 다른 파일을 다루고 앞선 작업에 의존하지 않아 병렬로 할 수 있습니다.
- `[<PREFIX>-US-N]`: 이 작업이 속한 시나리오. 시나리오 단계의 작업에만 붙입니다.
- 필드 제약을 구현하는 작업은 `data-model.md`의 `<엔티티>.<필드>`를 적습니다.

## 1단계: 준비

- [X] T001 계약에서 코드를 다시 생성합니다. 계약(`posts.yaml`의 `PUT`, `DELETE /posts/{postId}`, `GET /posts/{postId}/edit`, `PostDetail.canEdit`, `PostDetail.canDelete`, `common.yaml`로 옮긴 `PostId`, `openapi.yaml`의 새 경로)은 PM이 고쳤습니다. 새 리소스 파일이 없으므로 생성 설정은 바꾸지 않습니다. 생성하면 `api.StrictServerInterface`에 `UpdatePost`, `DeletePost`, `GetPostForEdit`가 생겨 `internal/server`가 컴파일되지 않으므로, 같은 작업에서 `posts.go`에 오류(`not implemented`)만 돌려주는 세 자리를 둡니다(T008, T015에서 구현). `GetPost`는 `CanEdit`, `CanDelete`를 `false`로 채워 둡니다(T008에서 구현). 검증: `go vet ./...` 통과, `frontend/lib/api/schema.gen.ts`에 `updatePost`, `deletePost`, `getPostForEdit`, `canEdit`이 있고 기존 테스트가 그대로 통과합니다. `backend/internal/api/*.gen.go`, `backend/internal/server/posts.go`, `frontend/lib/api/schema.gen.ts`
  - 구현 시 확인: PM이 scratchpad에서 같은 계약으로 생성해 `go vet ./internal/api/` 통과와 openapi-typescript 생성을 봤습니다. `PostId`를 옮겨 `comments.go`가 생성 타입 이름을 쓰는 곳이 있으면 함께 고칩니다.
- [X] T002 운영 로그에 게시글 삭제를 더하는 마이그레이션을 씁니다. data-model.md AdminLog.postId(Post.id 참조)를 더하고, AdminLog.action CHECK에 `delete_post`를 더하며, AdminLog.commentId와 AdminLog.postId의 `action`별 필수 CHECK를 data-model.md 표대로 바꿉니다. Down은 되돌립니다(data-model.md AdminLog의 Down 조건). 검증: goose `up`, `down`, `up`이 테스트 DB에서 통과하고, `delete_post` 행에 `post_id`가 없거나 `delete_comment` 행에 `comment_id`가 없으면 DB가 거절합니다. `backend/db/migrations/00004_add_post_to_admin_logs.sql`

## 2단계: 기반

- [X] T003 [P] 테스트 데이터 도우미를 더합니다. 백엔드: 게시글이 삭제됐는지 읽기, 게시글의 제목, 내용, `updated_at` 읽기, 운영 로그 읽기에 `post_id` 더하기(기존 `AdminLogs`의 호출부는 그대로 동작). E2E: 게시글 하나 넣기(작성자, 제목, 내용을 정해 ID를 돌려줌), 게시글이 삭제됐는지, 게시글의 삭제되지 않은 댓글 수와 삭제된 댓글 수, `adminLogs`에 `postId` 더하기. 기존 도우미의 동작은 바꾸지 않습니다. 검증: 기존 테스트 통과. `backend/internal/testdb/`, `frontend/e2e/db.ts`

**체크포인트**: 기반이 준비되어 시나리오 구현을 시작할 수 있습니다. `scripts/check.sh` exit 0.

## 3단계: CB-US-7 게시글 수정 (P2)

- 목표: 작성자 본인이 상세의 수정 버튼으로 기존 내용이 채워진 수정 화면에서 글을 고치고, 저장하면 상세에 바뀐 내용과 "수정됨"이 보입니다.
- 단독 테스트: 회원 두 명과 그중 한 명의 게시글을 넣고, 각 계정과 관리자 계정으로 수정 가능 여부를 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-7 시나리오 1 (수정 버튼, 기존 내용이 채워진 수정 화면) | `backend/internal/server/posts_test.go`: `TestGetPost_Permissions`, `TestGetPostForEdit_Author`<br>`frontend/e2e/post-manage.spec.ts`: "작성자가 수정을 누르면 기존 제목과 내용이 채워진 수정 화면이 열린다" | T004, T005 |
| CB-US-7 시나리오 2 (저장하면 바뀐 내용과 "수정됨") | `backend/internal/server/posts_test.go`: `TestUpdatePost_Success`<br>`frontend/e2e/post-manage.spec.ts`: "수정해 저장하면 상세에 바뀐 내용과 수정됨이 보인다" | T004, T005 |
| CB-US-7 시나리오 3 (남의 글에는 수정 버튼 없음) | `backend/internal/server/posts_test.go`: `TestGetPost_Permissions`, `TestUpdatePost_Forbidden`, `TestGetPostForEdit_Forbidden`<br>`frontend/e2e/post-manage.spec.ts`: "다른 회원과 관리자에게는 남의 글 수정 버튼이 보이지 않는다" | T004, T005 |

### 테스트

<!-- 구현보다 먼저 작성하고, 실패하는 것을 확인합니다. -->

- [X] T004 [P] [CB-US-7] 상세의 권한 값, 수정용 읽기, 수정 핸들러 테스트를 테스트 DB에서 씁니다. `PUT` 요청에는 `Origin: <APP_ORIGIN>`과 `testdb.InsertSession`으로 만든 세션 쿠키를 답니다.
  - `TestGetPost_Permissions`: 회원 A의 글, 관리자의 글 → `GET /posts/{id}`의 `canEdit`, `canDelete`가 A의 쿠키로 A의 글 `true`, `true`, 회원 B의 쿠키로 `false`, `false`, 관리자 쿠키로 A의 글 `false`, `true`, 관리자 자기 글 `true`, `true`, 쿠키 없음과 만료된 세션은 `false`, `false`(data-model.md "계산 값"). 조회수는 요청마다 1씩 오릅니다(기존 동작 그대로).
  - `TestGetPostForEdit_Author`: A의 쿠키로 `GET /posts/{id}/edit` → 200, `title`, `body`가 DB와 같음. 조회수 그대로. 관리자 자기 글도 200(CB-D-004).
  - `TestGetPostForEdit_Forbidden`: B의 쿠키, 관리자 쿠키로 A의 글 → 403. 쿠키 없음, 만료된 세션 → 401. 없는 글, 삭제된 글 → 404. 정수가 아닌 `postId` → 400.
  - `TestUpdatePost_Success`: A의 쿠키로 제목 `"  새 제목  "`, 내용 `"\n 첫 줄\n둘째 줄 "` → 204. DB의 Post.title은 `새 제목`, Post.body는 보낸 그대로, Post.updatedAt 있음, Post.authorId, Post.createdAt, Post.viewCount 그대로(data-model.md Post). 이어서 `GET /posts/{id}`가 바뀐 값과 `updatedAt`을 줍니다. 같은 값으로 다시 보내면 204이고 Post.updatedAt이 바뀝니다. 50자 제목, 이모지가 섞인 5,000자 내용(코드 포인트)도 204. 관리자 자기 글도 204.
  - `TestUpdatePost_InvalidInput`: 표 기반으로 빈 제목, 공백만 있는 제목과 내용(전각 공백 포함), 51자 제목, 5,001자 내용, 두 칸 모두 틀림 → 400과 `fields`의 틀린 칸 모두 `invalid`(CB-D-022). DB 그대로.
  - `TestUpdatePost_Forbidden`: B의 쿠키, 관리자 쿠키로 A의 글 → 403이고 입력이 틀려도 403(권한이 입력값 검사보다 먼저, plan.md 3절 "검사 순서와 응답"). DB 그대로.
  - `TestUpdatePost_Unauthenticated`: 쿠키 없음, 만료된 세션 → 401, 틀린 입력값이어도 401. `Origin` 없음 → 403.
  - `TestUpdatePost_NotFound`: 없는 글, 삭제된 글 → 404이고 삭제된 글의 Post.updatedAt 그대로.
  - 오류 응답은 상태 코드와 `Error` JSON, `fields`의 `field`와 `reason`만 봅니다(`backend/AGENTS.md`). `backend/internal/server/posts_test.go`
- [X] T005 [CB-US-7] 게시글 수정 E2E를 씁니다(`frontend/e2e/auth.ts`의 `logIn`, T003의 도우미). 회원 A, B와 관리자, A의 글을 E2E DB에 넣고, 상세는 목록에서 제목을 눌러 엽니다. 요소는 역할과 이름(링크 "수정", 버튼 "삭제", 제목 "글 수정", 레이블 "제목", "내용", 버튼 "저장", 링크 "취소")으로 찾습니다.
  - "작성자가 수정을 누르면 기존 제목과 내용이 채워진 수정 화면이 열린다": A로 로그인 → 목록에서 제목 클릭 → 조회수 확인 → "수정" 클릭 → 주소 `/posts/<id>/edit`, 문서 제목 "글 수정", 입력창에 저장된 제목과 내용, 글자 수 표시가 그 길이. DB 조회수 그대로.
  - "수정해 저장하면 상세에 바뀐 내용과 수정됨이 보인다": 위에 이어 제목과 내용을 바꿔 "저장" → 주소 `/posts/<id>`, 바뀐 제목과 내용, "수정됨"과 수정 시각, 조회수가 수정 화면에 들어가기 전보다 1 많음(plan.md 3절 "저장 성공"). `page.goBack()` → 수정 화면이 아니고 수정 전 제목과 내용이 보이지 않음. 목록으로 가면 바뀐 제목.
  - "다른 회원과 관리자에게는 남의 글 수정 버튼이 보이지 않는다": B로 로그인해 A의 글 상세 → "수정", "삭제" 없음. 관리자로 → "수정" 없고 "삭제" 있음. 관리자 자기 글 → 둘 다 있음. 방문자 → 둘 다 없음. B와 관리자가 `/posts/<id>/edit`을 열면 찾을 수 없는 게시글 화면(plan.md 3절 "수정 화면을 열 수 없는 경우").
  - 이 밖에: 제목을 비우고 내용에 공백만 남겨 "저장" → 작성 화면과 같은 빈 항목 안내와 제목 칸 포커스, DB 그대로. 내용에 5,001자 `fill` → 5,000자와 최대치 안내. "취소" → 주소 `/posts/<id>`, DB 그대로. 50자 제목과 5,000자 내용인 글로 수정 화면을 열면 처음부터 두 칸의 최대치 안내가 보임(plan.md 3절 "수정 화면"). 방문자가 `/posts/<id>/edit`을 열면 주소 `/login?next=%2Fposts%2F<id>%2Fedit`, A로 로그인하면 수정 화면(CB-FR-037). 수정 화면을 연 뒤 DB에서 A의 세션을 지우고 "저장" → 주소 `/login?next=%2Fposts%2F<id>%2Fedit`. "저장"을 누른 뒤 응답 전까지 버튼 비활성(`page.route`로 응답을 늦춤). `page.route`로 `PUT`이 500을 주게 하면 입력이 그대로이고 버튼이 다시 켜짐(plan.md 3절 "예상하지 못한 저장 응답").
  - `frontend/e2e/post-manage.spec.ts`

### 구현

<!-- 순서: 모델 → 서비스 → 엔드포인트 → 화면 → 통합 -->

- [X] T006 [CB-US-7] 게시글 쿼리를 씁니다. 상세(`ViewPost`): RETURNING에 Post.authorId를 더합니다(`GetPost`의 `canEdit`, `canDelete` 판정). 작성자 읽기(수정용 읽기 겸): 삭제되지 않은 게시글의 Post.authorId와 Post.title, Post.body(없으면 행 없음). 수정: 삭제되지 않은 게시글의 Post.title, Post.body를 바꾸고 Post.updatedAt을 현재 시각으로 기록합니다(행이 없으면 바뀐 행 0). sqlc로 생성합니다. `backend/db/queries/posts.sql`, `backend/internal/db/`
- [X] T007 [CB-US-7] 수정 화면용 폼을 함께 쓰게 바꿉니다. `app/posts/new/post-form.tsx`를 `app/_components/post-form.tsx`로 옮기고, 처음 값, 부를 API, 제출 버튼 문구, 취소 링크, 성공과 401의 이동 주소를 화면이 정하게 합니다(plan.md 3절 "폼을 함께 쓰기"). 작성 화면의 동작과 문구는 그대로입니다. 검증: 기존 `frontend/e2e/post-write.spec.ts`와 Vitest가 그대로 통과합니다. `frontend/app/_components/post-form.tsx`, `frontend/app/posts/new/page.tsx`, `frontend/app/posts/new/post-form.tsx`(옮김)
- [X] T008 [CB-US-7] 핸들러를 구현합니다. `GetPost`는 세션의 회원(없어도 됨)으로 `canEdit`, `canDelete`를 정합니다(data-model.md "계산 값"). `GetPostForEdit`: 로그인(401) → 작성자 읽기(404) → 작성자 본인인지(403) → 200. `UpdatePost`: 로그인(401) → 작성자 읽기(404) → 작성자 본인인지(403) → `validatePost`(400 `fields`) → 수정(바뀐 행이 없으면 404) → 204(plan.md 3절 "검사 순서와 응답", "검사 코드"). 검증: T004 통과. `backend/internal/server/posts.go`
- [X] T009 [CB-US-7] 화면을 만듭니다.
  - 상세 `page.tsx`: 상세 API에도 요청의 쿠키를 싣고, 게시글 머리 오른쪽에 `canEdit`이면 "수정" 링크(`/posts/<id>/edit`), `canDelete`이면 "삭제" 버튼을 시안(`DetailAuthor.dc.html`, `DetailAdmin.dc.html`)대로 둡니다(plan.md 3절 "상세의 버튼"). 이 단계에서 "삭제"는 보이기만 하고, 팝업은 T016에서 붙입니다. "수정, 삭제 버튼은 다른 기능에서 만든다" 주석을 지웁니다.
  - 수정 화면 `edit/page.tsx`: 쿠키를 실어 `GET /posts/{postId}/edit`을 부르고, 200이면 T007의 폼에 처음 값을 넘깁니다(`<title>`과 제목 "글 수정", 버튼 "저장", 취소는 상세 링크, plan.md 3절 "수정 화면", "취소"). 403, 404, 정수가 아닌 주소는 `notFound()`, 401은 로그인 주소로 보냅니다(plan.md 3절 "수정 화면을 열 수 없는 경우"). 저장 결과(204, 400, 401, 그 밖)는 plan.md 3절 "저장 성공", "저장 중 세션 만료", "예상하지 못한 저장 응답"대로입니다.
  - `proxy.ts`: `/posts/<id>/edit`의 방문자를 로그인 주소로 보냅니다(plan.md 3절 "방문자 차단"). `config.matcher`에 경로를 더합니다.
  - 문구, `label`, `id`, `aria-*`, `placeholder`는 시안을 따르고, 시안 값이 토큰에 없으면 `@theme`에 더합니다(`frontend/AGENTS.md`). `frontend/app/posts/[postId]/page.tsx`, `frontend/app/posts/[postId]/post-actions.tsx`, `frontend/app/posts/[postId]/edit/page.tsx`, `frontend/proxy.ts`, `frontend/app/globals.css`(필요하면)
  - 구현 시 확인: 저장 뒤 상세에서 뒤로 가기로 수정 화면이나 수정 전 상세가 보이지 않게 하는 방법이, 상세 API를 두 번 부르지 않고 Next.js 16 클라이언트 캐시(`cacheComponents`)에서 실제로 되는지 확인합니다. 안 되면 PM에게 올립니다.
  - 구현 시 확인: 방문자가 정수가 아닌 수정 주소(`/posts/abc/edit`)를 열 때 로그인으로 보내는지, 찾을 수 없는 게시글 화면을 보이는지 확인하고 둘 중 어느 쪽인지 progress.md에 남깁니다.
  - 구현 시 확인: 상세 API에 쿠키를 싣도록 바꾼 뒤에도 뒤로 가기의 조회수 동작(CB-D-015)과 기존 `post-detail.spec.ts`가 그대로인지 확인합니다.
  - 구현 시 확인: proxy의 `config.matcher`는 빌드할 때 정적으로 읽으므로 리터럴로 씁니다(기존 주석). 경로 패턴이 `/posts/new`나 상세와 겹치지 않는지 봅니다.
- [X] T010 [CB-US-7] T005 E2E를 통과시키고 `scripts/check.sh`를 실행합니다.

**체크포인트**: CB-US-7이 "완료 정의 > 시나리오"를 모두 충족합니다.

## 4단계: CB-US-8 게시글 삭제 (P2)

- 목표: 작성자 본인과 관리자가 확인 팝업을 거쳐 글을 지우고, 지운 글과 그 댓글이 목록과 상세에서 바로 사라집니다. 관리자가 남의 글을 지우면 운영 로그가 남습니다.
- 단독 테스트: 댓글이 달린 게시글을 넣고 작성자, 관리자, 다른 회원 계정으로 삭제 버튼과 결과를 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-8 시나리오 1 (삭제를 누르면 확인 팝업) | `frontend/e2e/post-manage.spec.ts`: "작성자가 삭제를 누르면 확인 팝업이 뜬다" | T012 |
| CB-US-8 시나리오 2 (확정하면 글과 댓글이 목록, 상세에서 사라짐) | `backend/internal/server/posts_test.go`: `TestDeletePost_Author`<br>`frontend/e2e/post-manage.spec.ts`: "삭제를 확정하면 글과 댓글이 목록과 상세에서 바로 보이지 않는다" | T011, T012 |
| CB-US-8 시나리오 3 (관리자는 남의 글 삭제 버튼, 삭제 가능) | `backend/internal/server/posts_test.go`: `TestGetPost_Permissions`, `TestDeletePost_Admin`<br>`frontend/e2e/post-manage.spec.ts`: "관리자는 남의 글을 삭제할 수 있고 운영 로그가 남는다" | T004, T011, T012 |
| CB-US-8 시나리오 4 (관리자 삭제의 운영 로그) | `backend/internal/server/posts_test.go`: `TestDeletePost_Admin`<br>`frontend/e2e/post-manage.spec.ts`: "관리자는 남의 글을 삭제할 수 있고 운영 로그가 남는다" | T011, T012 |
| CB-US-8 시나리오 5 (일반 회원에게 남의 글 삭제 버튼 없음) | `backend/internal/server/posts_test.go`: `TestGetPost_Permissions`, `TestDeletePost_Forbidden`<br>`frontend/e2e/post-manage.spec.ts`: "다른 회원과 관리자에게는 남의 글 수정 버튼이 보이지 않는다" | T004, T005, T011 |

### 테스트

- [X] T011 [P] [CB-US-8] 게시글 삭제 핸들러 테스트를 씁니다. 요청에는 `Origin`과 세션 쿠키를 답니다.
  - `TestDeletePost_Author`: 회원 A의 글에 댓글 셋(하나는 이미 삭제됨) → A의 쿠키로 `DELETE /posts/{id}` → 204. DB의 게시글 행은 남아 있고 Post.deletedAt 있음(CB-FR-021). 게시됨이던 댓글 둘의 Comment.deletedAt이 Post.deletedAt과 같은 시각, 이미 삭제된 댓글의 `deleted_at`은 그대로(data-model.md Post "상태 전이"). `admin_logs` 행 없음. 이어서 `GET /posts`에 그 글이 없고, `GET /posts/{id}`, `GET /posts/{id}/comments`, `GET /posts/{id}/edit`, `PUT`이 404. 같은 글을 다시 지우면 404. 관리자 자기 글을 지우면 204이고 `admin_logs` 행 없음(CB-D-024).
  - `TestDeletePost_Admin`: 관리자 쿠키로 A의 글 → 204, `admin_logs`에 한 행(AdminLog.adminId가 관리자, AdminLog.action `delete_post`, AdminLog.postId가 그 글, AdminLog.commentId 없음). 함께 지운 댓글의 행은 없음.
  - `TestDeletePost_Forbidden`: 회원 B의 쿠키로 A의 글 → 403이고 게시글과 댓글의 `deleted_at` 그대로.
  - `TestDeletePost_NotFound`: 없는 글 → 404. 정수가 아닌 `postId` → 400.
  - `TestDeletePost_Unauthenticated`: 쿠키 없음, 만료된 세션 → 401. `Origin` 없음 → 403. 각 경우 그대로.
  - `backend/internal/server/posts_test.go`
- [X] T012 [CB-US-8] 게시글 삭제 E2E를 씁니다. 회원 A, B와 관리자, A의 글(댓글 셋), A의 댓글 없는 글, B의 글을 넣고, 상세는 목록에서 제목을 눌러 엽니다.
  - "작성자가 삭제를 누르면 확인 팝업이 뜬다": A로 로그인 → 댓글 셋인 글 상세 → "삭제" → `alertdialog` "게시글을 삭제할까요?", 설명 "이 글에 달린 댓글 3개도 함께 삭제돼요. 삭제한 뒤에는 되돌릴 수 없어요.", 포커스 "취소". "취소" → 팝업 닫힘, 글 그대로, 포커스가 "삭제" 버튼. 다시 "삭제" → Esc → 같음. 그 상세에서 댓글 하나를 더 등록한 뒤 "삭제" → 설명의 수가 4. 팝업을 닫고 댓글 하나를 지운 뒤 "삭제" → 설명의 수가 3. 댓글 없는 글의 팝업 설명은 "삭제한 뒤에는 되돌릴 수 없어요."만(plan.md 3절 "시안의 제안 문구"). 팝업이 열린 동안 머리글을 누를 수 없음(CB-D-025).
  - "삭제를 확정하면 글과 댓글이 목록과 상세에서 바로 보이지 않는다": 위에 이어 팝업의 "삭제" → 주소 `/`, 목록에 그 제목 없음. `page.goBack()` → 돌아간 화면(삭제 전 목록)에도 그 제목 없음(plan.md 3절 "삭제 뒤 남은 화면"). 다른 글의 조회수는 그대로. DB의 그 글 `deleted_at` 있음, 댓글 모두 삭제됨, 운영 로그 없음. 지운 글의 상세 주소를 열면 찾을 수 없는 게시글 화면.
  - "관리자는 남의 글을 삭제할 수 있고 운영 로그가 남는다": 관리자로 로그인 → B의 글 상세 → "수정" 없고 "삭제" 있음 → 확정 → 주소 `/`, 그 제목 없음. 운영 로그에 관리자, `delete_post`, 그 글 ID 한 행.
  - 이 밖에: 팝업을 연 뒤 DB에서 그 글을 지우고 확정 → 주소 `/`(404, plan.md 3절 "삭제 결과"). 확정 뒤 응답 전까지 팝업 버튼 비활성. 팝업을 연 뒤 DB에서 그 회원의 세션을 지우고 확정 → 주소 `/login?next=%2Fposts%2F<id>`. `page.route`로 `DELETE`가 500을 주게 하면 팝업이 닫히고 상세 그대로.
  - `frontend/e2e/post-manage.spec.ts`

### 구현

- [X] T013 [CB-US-8] 삭제 쿼리를 씁니다. 삭제되지 않은 게시글에 Post.deletedAt을 기록하고, 같은 쿼리 안에서 그 게시글의 게시됨 댓글에 Comment.deletedAt을 Post.deletedAt과 같은 시각으로 기록하며, 로그를 남겨야 하면(인자) 지운 행에 대해서만 AdminLog 한 행(AdminLog.adminId, AdminLog.action `delete_post`, AdminLog.postId)을 넣습니다(writable CTE, plan.md 3절 "삭제와 운영 로그"). 지운 게시글 행 수를 돌려줍니다. sqlc로 생성합니다. `backend/db/queries/posts.sql`, `backend/internal/db/`
- [X] T014 [P] [CB-US-8] 삭제 팝업이 보일 댓글 수를 상세의 "댓글 N"과 맞춥니다. 댓글 영역이 등록, 삭제 뒤 바꾼 수를 팝업이 읽을 수 있게 합니다(data-model.md "계산 값" 함께 삭제되는 댓글 수, plan.md 3절 "시안의 제안 문구"). 댓글 기능의 동작은 바뀌지 않아야 합니다. 검증: 기존 `frontend/e2e/comments.spec.ts` 통과. `frontend/app/posts/[postId]/comments.tsx`, `frontend/lib/comment-counts.ts`(쓰면)
- [X] T015 [CB-US-8] `DeletePost` 핸들러를 구현합니다. 로그인(401) → 작성자 읽기(404) → 권한(작성자 본인도 관리자도 아니면 403) → 삭제(로그는 관리자이고 작성자가 아닐 때, data-model.md AdminLog "기록 조건", 지운 행이 없으면 404) → 204. 검증: T011 통과. `backend/internal/server/posts.go`
- [X] T016 [CB-US-8] 상세의 "삭제"에 팝업을 붙입니다. `ModalDeletePost.dc.html`의 모달 팝업(문구는 plan.md 3절 "시안의 제안 문구", `role`, `aria-*`는 시안 그대로, 기본 포커스 "취소", 화면 전체를 덮음)을 열고, "취소"와 Esc, 확정 결과(204, 404, 401, 그 밖)는 plan.md 3절 "삭제 팝업", "삭제 결과"대로입니다. 삭제 뒤 목록과 뒤로 가기로 돌아간 화면에 지운 글이 없어야 합니다(plan.md 3절 "삭제 뒤 남은 화면"). `frontend/app/posts/[postId]/post-actions.tsx`, 팝업을 댓글과 함께 쓰면 `frontend/app/_components/`
  - 구현 시 확인: 삭제 뒤 `page.goBack()`으로 돌아간 이전 목록에 지운 글이 남지 않게 하는 방법이, 상세 API를 다시 부르지 않고 Next.js 16 클라이언트 캐시에서 실제로 되는지 확인합니다. 안 되면 PM에게 올립니다.
- [X] T017 [CB-US-8] T012 E2E를 통과시키고 `scripts/check.sh`를 실행합니다.

**체크포인트**: CB-US-8이 "완료 정의 > 시나리오"를 모두 충족합니다.

## 5단계: 마무리

- [X] T018 quickstart.md의 시나리오와 자동 검증을 실행하고 결과를 `progress.md`에 남깁니다.
- [X] T019 docs ADR-0006의 확인 방법을 다시 실행합니다: `oapi-codegen/runtime`을 import하는 파일은 `*.gen.go`뿐입니다.
- [X] T020 docs ADR-0007의 확인 방법을 실행합니다: 테스트 파일과 `backend/internal/testdb/` 밖의 `backend/` 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다.
- [X] T021 인증 정보와 작성 내용 확인: 프론트엔드 코드가 세션 ID, 회원 역할, 고치던 제목과 내용을 브라우저 저장소(`localStorage`, `sessionStorage`, `document.cookie`)에 두지 않습니다(`docs/tech-stack.md` 기술 제약).

## 의존성과 실행 순서

- 준비 → 기반 → CB-US-7 → CB-US-8 → 마무리
- T001, T002 → T003. T004, T005는 T003 뒤.
- CB-US-7 구현: T004, T006 → T008. T007, T008 → T009 → T010.
- CB-US-8은 CB-US-7의 작성자 읽기 쿼리, 상세의 버튼과 권한 값을 씁니다. T011, T013 → T015. T014는 T009와 병렬. T015, T014, T009 → T016 → T017.
- 시나리오 안에서: 테스트 → 모델 → 서비스 → 엔드포인트 → 화면 → 통합

## 완료 정의

<!-- 완료는 이 목록으로만 판정합니다. 각 항목은 실행한 명령과 출력(또는 그 요약과 exit code)을 증거로 남깁니다. "통과했다"는 말만으로는 완료로 보지 않습니다. -->

### 시나리오

- [X] 수용 시나리오마다 검증하는 테스트가 있고, 모두 통과합니다
- [X] 이 시나리오 단계의 작업이 모두 체크되어 있습니다
- [X] quickstart.md의 해당 시나리오를 실행해 기대 결과를 확인했습니다

### 기능

- [X] 모든 시나리오가 "완료 정의 > 시나리오"를 충족합니다
- [X] quickstart.md의 자동 검증 명령 `scripts/check.sh`가 exit code 0으로 끝납니다
- [X] docs ADR-0002: 마이그레이션 00004가 goose `up`, `down`, `up`으로 통과합니다(T002)
- [X] docs ADR-0004: `scripts/check.sh`의 "생성 코드가 원본(계약, SQL)과 맞는지 확인" 단계가 통과합니다(다시 생성해도 변경 없음)
- [X] docs ADR-0006: `oapi-codegen/runtime`을 import하는 파일이 `*.gen.go`뿐입니다(T019)
- [X] docs ADR-0007: 애플리케이션 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다(T020)
- [X] docs ADR-0003, `docs/tech-stack.md`: 인증 정보가 `HttpOnly` 쿠키로만 오가고, 화면이 세션 ID와 고치던 내용을 브라우저 저장소에 두지 않습니다(T021)
- [X] 코드 리뷰의 발견 사항을 처리하고 progress.md에 남겼습니다
- [x] QA가 통과를 보고했습니다
- [x] 사용자가 완료를 확인했습니다
