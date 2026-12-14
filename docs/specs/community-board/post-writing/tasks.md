# 작업: 게시글 작성

- 입력: plan.md, data-model.md, quickstart.md, ../spec.md, ../contracts/

## 형식

`- [ ] T001 [P] [<PREFIX>-US-N] 설명과 파일 경로`

- `[P]`: 다른 파일을 다루고 앞선 작업에 의존하지 않아 병렬로 할 수 있습니다.
- `[<PREFIX>-US-N]`: 이 작업이 속한 시나리오. 시나리오 단계의 작업에만 붙입니다.
- 필드 제약을 구현하는 작업은 `data-model.md`의 `<엔티티>.<필드>`를 적습니다.

## 1단계: 준비

- [X] T001 계약에서 코드를 다시 생성합니다. 계약(`posts.yaml`의 `POST /posts`, `common.yaml`의 `FieldError.field`)은 PM이 고쳤습니다. 생성 설정은 바꾸지 않습니다(`posts.yaml`, `common.yaml`은 이미 연결되어 있습니다). 생성하면 `api.StrictServerInterface`에 `CreatePost`가 생겨 `internal/server`가 컴파일되지 않으므로, 같은 작업에서 `posts.go`에 오류(`not implemented`)만 돌려주는 `CreatePost` 자리를 둡니다(T007에서 구현). 검증: `go vet ./...` 통과, `frontend/lib/api/schema.gen.ts`에 `createPost`, `CreatedPost`가 있고 기존 테스트가 그대로 통과합니다. `backend/internal/api/*.gen.go`, `backend/internal/server/posts.go`, `frontend/lib/api/schema.gen.ts`
  - 구현 시 확인: PM이 scratchpad에서 같은 계약으로 생성해 `go vet ./internal/api/` 통과와 openapi-typescript 7.13.0 생성을 봤습니다. `FieldErrorField`의 새 상수 이름은 `api.Title`, `api.Body`입니다.

## 2단계: 기반

- [X] T002 [P] E2E 로그인 도우미를 둡니다. `insertMember`(`frontend/e2e/db.ts`)로 만든 회원으로 로그인 화면(`/login`)에서 이메일과 비밀번호(`memberPassword`)를 넣고 로그인한 뒤 머리글의 "<닉네임> 님"을 기다리는 `logIn(page, email, nickname)`을 만듭니다. `frontend/e2e/login.spec.ts`에 같은 절차가 있으면 이 도우미를 쓰게 바꿔도 됩니다. 검증: 기존 E2E 통과. `frontend/e2e/auth.ts`

**체크포인트**: 기반이 준비되어 시나리오 구현을 시작할 수 있습니다. `scripts/check.sh` exit 0.

## 3단계: CB-US-5 게시글 작성 (P1) MVP

- 목표: 로그인한 회원이 글쓰기 버튼으로 작성 화면에 들어가 글을 등록하면 상세로 이동합니다. 방문자는 로그인 화면으로 가고, 로그인하면 작성 화면으로 돌아옵니다.
- 단독 테스트: 회원 계정으로 로그인해 작성, 입력 제한, 취소를 확인합니다. 방문자로 글쓰기를 눌러 로그인 화면과 복귀를 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-5 시나리오 1 (등록하면 상세로, 목록 맨 위) | `backend/internal/server/posts_test.go`: `TestCreatePost_Success`<br>`frontend/e2e/post-write.spec.ts`: "등록하면 새 글의 상세로 이동하고 목록 맨 위에 보인다" | T003, T005 |
| CB-US-5 시나리오 2 (비우면 안내, 등록 안 됨) | `backend/internal/server/posts_test.go`: `TestCreatePost_InvalidInput`<br>`frontend/e2e/post-write.spec.ts`: "제목이나 내용을 비우면 안내가 보이고 등록되지 않는다" | T003, T005 |
| CB-US-5 시나리오 3 (51자, 5,001자를 넘겨 넣을 수 없음) | `frontend/lib/char-count.test.ts`: `limitChars`<br>`backend/internal/server/posts_test.go`: `TestCreatePost_InvalidInput`(51자, 5,001자)<br>`frontend/e2e/post-write.spec.ts`: "제목은 50자, 내용은 5,000자를 넘겨 입력할 수 없다" | T003, T004, T005 |
| CB-US-5 시나리오 4 (글자 수가 실시간으로 바뀜) | `frontend/lib/char-count.test.ts`: `countChars`<br>`frontend/e2e/post-write.spec.ts`: "입력하면 글자 수가 바로 바뀐다" | T004, T005 |
| CB-US-5 시나리오 5 (취소하면 저장 안 됨) | `frontend/e2e/post-write.spec.ts`: "취소하면 작성 중인 내용은 저장되지 않는다" | T005 |
| CB-US-5 시나리오 6 (방문자의 글쓰기는 로그인 화면) | `backend/internal/server/posts_test.go`: `TestCreatePost_Unauthenticated`<br>`frontend/e2e/post-write.spec.ts`: "방문자가 글쓰기를 누르면 로그인 화면으로 간다" | T003, T005 |
| CB-US-4 시나리오 4 (글쓰기에서 로그인하면 작성 화면, CB-D-017) | `frontend/e2e/post-write.spec.ts`: "글쓰기에서 로그인하면 글 작성 화면으로 돌아온다" | T005 |

### 테스트

<!-- 구현보다 먼저 작성하고, 실패하는 것을 확인합니다. -->

- [X] T003 [P] [CB-US-5] `POST /posts` 핸들러 테스트를 테스트 DB에서 씁니다. 요청에는 `Origin: <APP_ORIGIN>`과 `testdb.InsertSession`으로 만든 세션 쿠키를 답니다. `TestCreatePost_Success`: 제목 `"  제목  "`, 내용 `"\n 첫 줄\n둘째 줄 "` → 201, 본문 `id`. DB의 그 게시글은 작성자가 세션의 회원(Post.authorId), 제목 `"제목"`(Post.title, 앞뒤 공백 제거), 내용은 보낸 그대로(Post.body), 조회수 0, `updated_at`, `deleted_at` 없음. 이어서 `GET /posts`의 첫 항목이 이 글입니다(이미 있던 게시글보다 위). 관리자(`role = 'admin'`) 세션으로도 201(CB-D-004). 제목 50자, 내용 5,000자는 201이고, 이모지가 섞인 50자 제목(코드 포인트 50, UTF-16 길이 50 초과)도 201입니다. `TestCreatePost_InvalidInput`: 표 기반으로 제목 빈 값, 공백만(`"  "`, `"\t\n"`, 전각 공백 `"　"`), 앞뒤 공백을 지우면 51자, 그냥 51자, 내용 빈 값, 줄바꿈만, 5,001자 → 400과 해당 `field`(`title`, `body`)의 `reason` `invalid`. 둘 다 틀리면 `fields` 둘. 게시글 수 그대로. `TestCreatePost_Unauthenticated`: 쿠키 없음, 없는 세션, 만료된 세션 → 401, 틀린 입력값이어도 401(로그인 확인이 먼저, plan.md 3절 "응답"). `Origin` 없음 → 403. 오류 응답은 상태 코드와 `Error` JSON, `fields`의 `field`와 `reason`만 봅니다(`backend/AGENTS.md`). `backend/internal/server/posts_test.go`
- [X] T004 [P] [CB-US-5] 글자 수 함수의 단위 테스트를 씁니다(Vitest). `countChars`: `""` 0, `"abc"` 3, `"가나다"` 3, `"🏔a"` 2(코드 포인트, data-model.md "화면의 입력값"), `"a\nb"` 3. `limitChars(value, max)`: 최대 이하면 그대로, 넘으면 앞에서부터 max 코드 포인트만 남김(`"가".repeat(51)` → 50자, 이모지를 반으로 자르지 않음). 표시 형식: `5000` → `"5,000"`(`ko-KR`). `frontend/lib/char-count.test.ts`
- [X] T005 [CB-US-5] 게시글 작성 E2E를 씁니다(T002의 `logIn`, `frontend/e2e/db.ts`의 도우미). 요소는 역할과 이름(레이블 "제목", "내용", 버튼 "등록", 링크 "취소", "글쓰기")으로 찾습니다.
  - "등록하면 새 글의 상세로 이동하고 목록 맨 위에 보인다": 게시글을 몇 개 넣고 로그인 → 목록의 "글쓰기" → 주소 `/posts/new`, 문서 제목 "글 작성", 제목과 줄바꿈이 든 내용을 넣고 "등록" → 주소 `/posts/{새 id}`, 제목, 내용, 작성자 닉네임, "조회 1"(상세를 한 번만 부름, plan.md 3절 "등록 성공"). `page.goBack()` → 주소 `/`. 목록을 새로 열면 첫 행의 제목이 새 글입니다.
  - "제목이나 내용을 비우면 안내가 보이고 등록되지 않는다": 둘 다 빈 채 "등록" → `role="alert"`에 `WriteError.dc.html`의 폼 위 문구, 두 칸 아래 문구, 두 칸 `aria-invalid="true"`, 제목 칸에 포커스. 제목만 넣고 등록 → 내용 칸만 오류이고 포커스는 내용 칸. 제목에 띄어쓰기만, 내용에 줄바꿈만 → 두 칸 오류(CB-D-022). 각 경우 주소 `/posts/new` 그대로이고 DB의 게시글 수 그대로.
  - "제목은 50자, 내용은 5,000자를 넘겨 입력할 수 없다": 제목에 51자, 내용에 5,001자를 `fill` → 입력창 값이 50자, 5,000자, 글자 수 "50 / 50", "5,000 / 5,000", `WriteMax.dc.html`의 두 최대치 안내. 그 상태로 "등록" → 상세로 이동. 이모지 50개 제목 → 입력창 값이 이모지 50개, "50 / 50".
  - "입력하면 글자 수가 바로 바뀐다": 빈 화면 "0 / 50", "0 / 5,000" → 내용에 한 글자씩 입력(`pressSequentially`) → 글자 수가 1, 2, 3으로 바뀜, 지우면 줄어듦. 제목도 같음. 최대치 안내는 최대에 이를 때만 보입니다.
  - "취소하면 작성 중인 내용은 저장되지 않는다": 제목과 내용을 넣고 "취소" → 주소 `/`, DB의 게시글 수 그대로. 다시 "글쓰기" → 두 칸이 비어 있음.
  - "방문자가 글쓰기를 누르면 로그인 화면으로 간다": 방문자로 목록의 "글쓰기" → 주소 `/login?next=%2Fposts%2Fnew`. `/posts/new`를 직접 열어도 같습니다. 게시글이 없는 목록과 없는 페이지(`/?page=99`)에도 "글쓰기"가 보입니다. 없는 세션 값의 `__Host-session` 쿠키를 넣고 `/posts/new` → 로그인 화면.
  - "글쓰기에서 로그인하면 글 작성 화면으로 돌아온다": 방문자로 "글쓰기" → 로그인 화면에서 로그인 → 주소 `/posts/new`, 머리글 "<닉네임> 님", 빈 작성 화면(CB-US-4 시나리오 4, CB-D-017).
  - 이 밖에: 작성 화면을 연 뒤 DB에서 그 회원의 세션을 지우고 "등록" → 주소 `/login?next=%2Fposts%2Fnew`(plan.md 3절 "작성 중 세션 만료"). "등록"을 누른 뒤 응답 전까지 버튼이 비활성입니다(`page.route`로 `/api/posts` 응답을 늦춰 확인).
  - `frontend/e2e/post-write.spec.ts`, `frontend/e2e/db.ts`(게시글 수 읽기, 세션 지우기 도우미가 필요하면)
  - 구현 시 확인: E2E 시드 게시글(`seedPosts`)의 `created_at`(`baseTime` 기준)이 현재 시각보다 앞이어야 새 글이 목록 맨 위에 옵니다.
  - 구현 시 확인: `router.replace`로 상세에 갈 때 상세 API가 한 번만 불려 "조회 1"이 되고, `page.goBack()`이 조회수를 올리지 않는지(CB-D-015).
  - 구현 시 확인: Playwright가 `__Host-` 쿠키를 `http://localhost:13000`에 넣으려면 `secure: true`, `path: "/"`, 도메인 없이 `url`로 넣어야 합니다.

### 구현

<!-- 순서: 모델 → 서비스 → 엔드포인트 → 화면 → 통합 -->

- [X] T006 [CB-US-5] 게시글 넣기 쿼리를 씁니다. Post.authorId, Post.title, Post.body를 넣고 `id`를 돌려줍니다. 나머지(Post.viewCount, Post.createdAt)는 DB 기본값이고, Post.updatedAt, Post.deletedAt은 넣지 않습니다. sqlc로 생성합니다. `backend/db/queries/posts.sql`, `backend/internal/db/`
- [X] T007 [CB-US-5] `CreatePost` 핸들러를 구현합니다. 세션 쿠키로 회원을 찾아(`currentMember`) 없으면 401. 제목은 앞뒤 공백을 지운 값, 내용은 받은 값으로 data-model.md Post.title, Post.body 규칙(비어 있음은 앞뒤 공백을 지워 판정, 길이는 코드 포인트)을 검사해 틀린 칸을 모두 400 `fields`로 줍니다. 맞으면 T006으로 넣고 201과 `id`. 검사 함수는 이 파일에 둡니다(plan.md 3절 "검사 코드의 위치"). 검증: T003 통과. `backend/internal/server/posts.go`
  - 구현 시 확인: 생성된 strict 핸들러는 핸들러를 부르기 전에 본문을 디코드합니다. 깨진 JSON은 로그인 여부와 관계없이 400(`RequestErrorHandlerFunc`)이 됩니다. 이 경우는 "로그인 확인이 먼저"의 예외로 두고, T003의 401 경우는 올바른 JSON으로 씁니다. `title`이나 `body`가 빠진 JSON은 빈 값으로 디코드되어 로그인했으면 400 `fields`, 아니면 401인지 확인합니다.
- [X] T008 [P] [CB-US-5] 글자 수 함수(`countChars`, `limitChars`, 천 단위 표시)를 구현합니다. 셈과 자르기는 data-model.md "화면의 입력값"(제목 입력, 내용 입력, 글자 수 표시)대로 코드 포인트 단위입니다. 검증: T004 통과. `frontend/lib/char-count.ts`
- [X] T009 [CB-US-5] proxy가 `/posts/new`의 방문자를 렌더링 전에 `/login?next=%2Fposts%2Fnew`로 보내게 합니다. 세션 쿠키가 없으면 API를 부르지 않고 보내고, 있으면 `GET /members/me`가 401일 때 보냅니다. 그 밖의 응답과 연결 실패에서는 화면을 그립니다. 기존 `/login`, `/signup`의 동작(로그인했으면 `/`)은 그대로입니다(plan.md 3절 "방문자 차단"). 검증: 기존 E2E 통과. `frontend/proxy.ts`
  - 구현 시 확인: `config.matcher`는 리터럴이어야 합니다(기존 주석). 쿠키 조건 없는 `/posts/new` 항목을 더하고 함수 안에서 경로로 나눕니다.
- [X] T010 [CB-US-5] 목록에 글쓰기 버튼을 둡니다. 표 위 오른쪽에 `/posts/new`로 가는 "글쓰기" 링크를 시안(`ListMember.dc.html`의 버튼, 아이콘 포함)대로 두고, 게시글 있음, 없음, 없는 페이지 화면 모두에 보입니다(plan.md 3절 "글쓰기 버튼"). "검색, 정렬, 글쓰기 자리는 다른 기능에서 채운다" 주석에서 글쓰기를 뺍니다. `frontend/app/page.tsx`
- [X] T011 [CB-US-5] 작성 화면을 만듭니다. `page.tsx`는 문서 제목 "글 작성"과 `<h1>`, 폼을 그립니다(데이터를 가져오지 않습니다). 폼(Client Component)은 `WriteEmpty.dc.html`대로 제목, 내용 칸과 글자 수, "취소"(`/`), "등록"을 둡니다. 입력은 data-model.md "화면의 입력값"(제목 입력, 내용 입력, 글자 수 표시)대로 T008로 세고 자릅니다(`maxlength` 속성을 쓰지 않습니다, plan.md 3절 "글자 수"). `aria-describedby`는 plan.md 3절 "글자 수 표시"대로 시안 값 그대로입니다. 최대에 이르면 `WriteMax.dc.html`의 안내와 주의 색입니다. "등록"을 누르면 등록 중 버튼을 끄고 브라우저용 클라이언트로 `POST /posts`를 부릅니다. 201이면 `/posts/{id}`로 replace 이동, 400이면 `WriteError.dc.html`대로 폼 위 안내, 칸 아래 문구, `aria-invalid`, `aria-describedby`, 첫 오류 칸 포커스(plan.md 3절 "빈 항목 오류 표시"), 401이면 `/login?next=%2Fposts%2Fnew`, 그 밖에는 폼을 그대로 두고 버튼을 다시 켭니다. 문구는 plan.md 3절 "시안의 제안 문구", `label`, `id`, `aria-*`, `placeholder`는 시안을 따릅니다. 작성 중인 내용을 브라우저 저장소에 두지 않습니다. `frontend/app/posts/new/page.tsx`, `frontend/app/posts/new/post-form.tsx`
  - 구현 시 확인: `/posts/new`가 `/posts/[postId]`보다 먼저 잡히는지(정적 세그먼트 우선).
  - 구현 시 확인: 한글 입력(IME) 조합 중에 값을 잘라도 조합이 깨지지 않는지 브라우저에서 직접 확인합니다. 자르는 것은 최대 글자 수를 넘을 때뿐입니다.
- [X] T012 [CB-US-5] T005 E2E를 통과시키고 `scripts/check.sh`를 실행합니다.

**체크포인트**: CB-US-5와 CB-US-4 수용 시나리오 4가 "완료 정의 > 시나리오"를 모두 충족합니다.

## 4단계: 마무리

- [X] T013 quickstart.md의 시나리오와 자동 검증을 실행하고 결과를 `progress.md`에 남깁니다.
- [X] T014 docs ADR-0006의 확인 방법을 다시 실행합니다: `oapi-codegen/runtime`을 import하는 파일은 `*.gen.go`뿐입니다.
- [X] T015 docs ADR-0007의 확인 방법을 실행합니다: 테스트 파일과 `backend/internal/testdb/` 밖의 `backend/` 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다.
- [X] T016 인증 정보와 작성 내용 확인: 프론트엔드 코드가 세션 ID나 작성 중인 내용을 브라우저 저장소(`localStorage`, `sessionStorage`, `document.cookie`)에 두지 않습니다(`docs/tech-stack.md` 기술 제약, CB-FR-016).

## 의존성과 실행 순서

- 준비 → 기반 → CB-US-5 → 마무리
- T001 → T002, T003, T004(병렬). T005는 T002 뒤.
- 구현: T003, T006 → T007. T004 → T008. T008, T009, T010 → T011 → T012.
- 시나리오 안에서: 테스트 → 모델 → 서비스 → 엔드포인트 → 화면 → 통합

## 완료 정의

<!-- 완료는 이 목록으로만 판정합니다. 각 항목은 실행한 명령과 출력(또는 그 요약과 exit code)을 증거로 남깁니다. "통과했다"는 말만으로는 완료로 보지 않습니다. -->

### 시나리오

- [X] 수용 시나리오마다 검증하는 테스트가 있고, 모두 통과합니다(CB-US-4 시나리오 4 포함)
- [X] 이 시나리오 단계의 작업이 모두 체크되어 있습니다
- [X] quickstart.md의 해당 시나리오를 실행해 기대 결과를 확인했습니다

### 기능

- [X] 모든 시나리오가 "완료 정의 > 시나리오"를 충족합니다
- [X] quickstart.md의 자동 검증 명령 `scripts/check.sh`가 exit code 0으로 끝납니다
- [X] docs ADR-0004: `scripts/check.sh`의 "생성 코드가 원본(계약, SQL)과 맞는지 확인" 단계가 통과합니다(다시 생성해도 변경 없음)
- [X] docs ADR-0006: `oapi-codegen/runtime`을 import하는 파일이 `*.gen.go`뿐입니다(T014)
- [X] docs ADR-0007: 애플리케이션 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다(T015)
- [X] docs ADR-0003, `docs/tech-stack.md`: 인증 정보가 `HttpOnly` 쿠키로만 오가고, 화면이 세션 ID와 작성 중인 내용을 브라우저 저장소에 두지 않습니다(T016)
- [X] 코드 리뷰의 발견 사항을 처리하고 progress.md에 남겼습니다
- [ ] QA가 통과를 보고했습니다
- [ ] 사용자가 완료를 확인했습니다
