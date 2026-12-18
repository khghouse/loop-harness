# 작업: 게시글 검색

- 입력: plan.md, data-model.md, quickstart.md, ../spec.md, ../contracts/

## 형식

`- [X] T001 [P] [<PREFIX>-US-N] 설명과 파일 경로`

- `[P]`: 다른 파일을 다루고 앞선 작업에 의존하지 않아 병렬로 할 수 있습니다.
- `[<PREFIX>-US-N]`: 이 작업이 속한 시나리오. 시나리오 단계의 작업에만 붙입니다.
- 필드 제약을 구현하는 작업은 `data-model.md`의 `<엔티티>.<필드>`를 적습니다.

## 1단계: 준비

- [ ] T001 계약 `GET /posts`의 `field`, `q`(PM이 명세에 반영함)로 코드를 다시 생성합니다. 백엔드는 `go generate ./...`, 프론트엔드는 `npm run generate:api`. 생성된 `ListPostsParams`에 `Field`, `Q`가 있는지 확인합니다. 이 시점에는 기존 테스트가 모두 통과해야 합니다(새 쿼리는 선택이라 기존 동작은 그대로). `backend/internal/api/`, `frontend/lib/api/schema.gen.ts`

## 2단계: 기반

이 기능에는 기반 작업이 없습니다. 테이블 변경이 없습니다.

## 3단계: CB-US-10 게시글 검색 (P3)

- 목표: 누구나 목록 화면에서 검색 조건과 검색어로 게시글을 찾고, 검색어를 비우면 전체 목록을 봅니다.
- 단독 테스트: 제목, 내용, 작성자가 다른 게시글을 넣고 조건별 검색 결과를 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-10 시나리오 1 | `backend/internal/server/posts_test.go`: `TestListPosts_SearchTitle`. `frontend/e2e/post-search.spec.ts`: "제목으로 검색하면 제목에 검색어가 든 글만 보인다" | T002, T004 |
| CB-US-10 시나리오 2 | `backend/internal/server/posts_test.go`: `TestListPosts_SearchAll`. `frontend/e2e/post-search.spec.ts`: "제목+내용으로 검색하면 내용에만 든 글도 보인다" | T002, T004 |
| CB-US-10 시나리오 3 | `backend/internal/server/posts_test.go`: `TestListPosts_SearchAuthor`. `frontend/e2e/post-search.spec.ts`: "작성자로 검색하면 그 작성자의 글이 보인다" | T002, T004 |
| CB-US-10 시나리오 4 | `backend/internal/server/posts_test.go`: `TestListPosts_EmptyQuery`. `frontend/e2e/post-search.spec.ts`: "검색어를 비우고 검색하면 전체 목록이 보인다" | T002, T004 |

### 테스트

<!-- 구현보다 먼저 작성하고, 실패하는 것을 확인합니다. -->

- [X] T002 [P] [CB-US-10] `GET /posts` 검색 핸들러 테스트를 씁니다. 각 테스트는 `httptest`로 실제 요청을 보내고 테스트 DB를 씁니다. 데이터는 시나리오 1, 2처럼 제목에 "모임"이 든 글 2개, 내용에만 든 글 1개, 삭제된 글 1개(제목에 "모임")와 회원 둘 이상을 넣습니다.
  - `TestListPosts_SearchTitle`: `field=title&q=모임` → 2개, `totalPages` 1. 삭제된 글은 빠집니다.
  - `TestListPosts_SearchAll`: `field=all&q=모임` → 3개. `field`를 빼도 같습니다(기본값 `all`).
  - `TestListPosts_SearchAuthor`: 회원 `푸른고래`의 글 3개, `고래사냥`의 글 1개, `산바람`의 글 1개. `field=author&q=푸른고래` → `푸른고래`의 글 3개(시나리오 3). `q=고래` → 4개(일부 포함, CB-D-026).
  - `TestListPosts_SearchMatching`: 표 기반. 영문 대소문자를 무시합니다(`hiking`이 `Hiking`에 맞음). `%`, `_`, `\`가 든 검색어는 그 글자가 든 글에만 맞습니다(예: `100%`가 "1000"에 맞지 않음, `a_c`가 "abc"에 맞지 않음). 검색어 앞뒤 공백은 지우고, 안의 공백은 그대로 비교합니다(data-model.md 검색 조건.q, "일치 규칙").
  - `TestListPosts_EmptyQuery`: `q`가 없음, 빈 값, 공백(띄어쓰기, 줄바꿈)만 있음 → `field`가 세 값 중 무엇이든, 또는 없어도 삭제되지 않은 전체 목록(CB-FR-006, CB-D-027).
  - `TestListPosts_SearchPaging`: 검색에 맞는 글 21개와 맞지 않는 글 5개 → 1페이지 20개, 2페이지 1개, `totalPages` 2, 3페이지 빈 `items`. 순서는 최신순이고, 댓글 수는 삭제되지 않은 댓글만 셉니다.
  - `TestListPosts_InvalidField`: `field=nickname&q=모임`, `field=&q=모임`, `field=nickname&q=`, `field=nickname`(q 없음) → 모두 400과 `Error` JSON. `field`를 `q`보다 먼저 검사합니다(data-model.md 검색 조건.field).
  - `backend/internal/server/posts_test.go`
- [X] T003 [P] [CB-US-10] 화면의 주소 읽기와 목록 주소 만들기 단위 테스트를 씁니다(data-model.md 검색 조건.field, 검색 조건.q).
  - 읽기: `field`가 세 값이면 그 값, 없음, 다른 값, 여러 번이면 `all`. `q`는 `trim()`한 값, 여러 번이면 빈 값, 공백만 있으면 빈 값(plan.md 3절 "화면이 주소를 읽는 법").
  - 목록 주소: 검색 중이면 `field`, `q`, `page`가 붙고, 아니면 `/?page=N`. 검색 중의 1페이지("첫 페이지로", plan.md 3절 "화면 상태" 3)는 같은 검색의 1페이지 주소. 검색어의 `&`, `#`, `%`, 공백이 인코딩되어 다시 읽으면 같은 값(plan.md 3절 "페이지 이동 링크").
  - `frontend/lib/params.test.ts`
- [X] T004 [P] [CB-US-10] 게시글 검색 E2E를 씁니다. 회원 셋(닉네임 `푸른고래`, `고래사냥`, `산바람`)과 quickstart.md "준비"와 같은 성격의 글을 넣습니다. 첫 화면은 `page.goto("/")`로 열고, 그 뒤 검색은 모두 검색창에서 조건을 고르고(`selectOption`) 검색어를 넣어 "검색" 버튼을 눌러 합니다(harness ADR-0026).
  - "제목으로 검색하면 제목에 검색어가 든 글만 보인다": "제목", `모임` → 2행. 주소에 `field=title`과 `q`. 검색창에 "제목"과 `모임`이 남아 있음.
  - "제목+내용으로 검색하면 내용에만 든 글도 보인다": 이어서 "제목+내용"으로 바꿔 검색 → 3행.
  - "작성자로 검색하면 그 작성자의 글이 보인다": "작성자", `푸른고래` → 그 회원의 글 3행. `고래` → 4행.
  - "검색어를 비우고 검색하면 전체 목록이 보인다": 조건 "제목" 검색 결과 화면에서 검색어를 지우고 "검색" → 삭제되지 않은 전체 글, 검색창 조건은 "제목" 그대로(plan.md 3절 "검색어가 비었을 때"). 띄어쓰기만 넣고 검색해도 같음.
  - "검색 결과가 없으면 안내가 보인다": "제목", `없는말` → `role="status"`에 "‘없는말’ 검색 결과가 없어요"와 "검색어를 바꾸거나 검색 조건을 ‘제목+내용’으로 넓혀 보세요.", 페이지 이동 영역 없음, 표 이름 "게시글 목록 (검색 결과 없음)". "작성자"로 같은 검색 → 같은 안내 문구 있음. "제목+내용"으로 같은 검색 → 안내 문구 없음(CB-D-028). "전체 목록 보기" → 주소 `/`, 전체 목록, 검색창 조건 "제목+내용"과 빈 검색어.
  - "검색 결과의 페이지를 옮겨도 검색이 이어진다": 맞는 글 105개와 맞지 않는 글 몇 개 → "2페이지" 링크를 눌러 20행, 주소에 `field`, `q`, `page=2`. "다음 5페이지"를 눌러 5행, 주소에 `field`, `q`, `page=6`. "이전 5페이지"를 눌러 주소에 `field`, `q`, `page=1`. 검색창 값 유지.
  - "뒤로 가기를 하면 검색창이 그 주소의 검색 상태를 보인다": 검색 → 결과에서 글 제목을 눌러 상세 → `page.goBack()` → 검색 결과와 검색창 값. 두 번 검색한 뒤 `page.goBack()` → 앞 검색의 결과와 검색창 값.
  - "검색어가 여러 번 오면 검색하지 않는다": 준비 단계로 `page.goto("/?field=title&q=모임&q=후기")` → 전체 목록, 검색창 조건 "제목"과 빈 검색어(plan.md 3절 "화면이 주소를 읽는 법", "검색창").
  - "머리글로 목록을 열면 검색창이 빈다": 조건 "작성자"로 검색 → 머리글 "COMMUNITY" → 주소 `/`, 전체 목록, 검색창 조건 "제목+내용"과 빈 검색어.
  - `frontend/e2e/post-search.spec.ts`. 데이터 준비 함수가 더 필요하면 `frontend/e2e/db.ts`

### 구현

<!-- 순서: 모델 → 서비스 → 엔드포인트 → 화면 → 통합 -->

- [X] T005 [CB-US-10] 목록 쿼리와 개수 쿼리에 검색 조건을 더합니다. 검색어가 빈 문자열이면 조건 없이 지금과 같고, 아니면 data-model.md "일치 규칙"대로 걸러 냅니다(field별 대상: Post.title, Post.body, Member.nickname). 검색어를 패턴으로 해석하지 않습니다(plan.md 3절 "일치 규칙"). 개수 쿼리는 `members`와 조인해야 작성자 조건을 셀 수 있습니다. sqlc로 생성합니다. `backend/db/queries/posts.sql`, `backend/internal/db/`
  - 구현 시 확인: `LIKE`, `ILIKE`를 쓰면 `ESCAPE` 절을 명시하고 `%`, `_`, `\`가 글자 그대로 비교되는지 T002 `TestListPosts_SearchMatching`으로 확인합니다.
- [X] T006 [CB-US-10] `ListPosts` 핸들러가 data-model.md 검색 조건.field를 먼저 검사하고(세 값이 아니면 `q`와 관계없이 400, 없으면 `all`), 검색 조건.q의 앞뒤 공백을 지워(`strings.TrimSpace`) 두 쿼리에 같은 조건으로 넘깁니다. 검증: T002 통과. `backend/internal/server/posts.go`
  - 구현 시 확인: 생성된 코드가 `field`의 enum 검사와 계약의 `default`를 적용하는지 확인합니다. 적용하지 않는다고 보고 핸들러가 직접 합니다. 생성 코드가 먼저 400을 주면 그 응답도 `Error` JSON인지 확인합니다.
  - 구현 시 확인: Go `strings.TrimSpace`와 JS `trim()`은 공백으로 보는 글자가 조금 다릅니다(예: U+FEFF). 화면은 지운 값을 넘기므로 화면 동작은 같습니다. API를 직접 불렀을 때의 차이는 받아들입니다.
- [X] T007 [CB-US-10] 주소의 `field`, `q` 읽기(data-model.md 검색 조건.field, 검색 조건.q, plan.md 3절 "화면이 주소를 읽는 법")와 목록 주소 도우미(plan.md 3절 "페이지 이동 링크")를 구현합니다. 검증: T003 통과. `frontend/lib/params.ts`
- [X] T008 [CB-US-10] 목록 화면에 검색을 붙입니다.
  - 검색창: `Main.dc.html`의 `form role="search"`를 `next/form`으로 만들어 글쓰기 버튼 줄 위에 둡니다. 값은 주소의 검색 상태이고, 주소가 바뀌면 함께 바뀌어야 합니다(plan.md 3절 "검색창"). `searchParams`를 읽으므로 `Suspense` 안에 둡니다. `frontend/app/search-form.tsx`, `frontend/app/page.tsx`
  - API 호출: 검색 중이면 `field`, 지운 `q`를 넘깁니다. 화면 상태 네 가지는 plan.md 3절 "화면 상태" 순서대로입니다. `frontend/app/page.tsx`
  - 검색 결과 없음: plan.md 3절 "검색 결과 없음 문구"(CB-D-028). `EmptyState`의 안내 문구를 선택으로 바꿉니다. 기존 사용처의 화면은 바뀌지 않아야 합니다. `frontend/app/page.tsx`, `frontend/app/_components/empty-state.tsx`
  - 페이지 이동: 검색 중이면 링크에 `field`, `q`를 붙이고, 마지막 페이지를 넘었을 때 "첫 페이지로"는 같은 검색의 1페이지입니다(plan.md 3절 "페이지 이동 링크", "화면 상태" 3). `frontend/app/pagination.tsx`, `frontend/app/page.tsx`
  - 시각: 시안의 검색창 크기, 색, 간격을 토큰으로 맞춥니다(plan.md 3절 "시각").
  - 검증: 기존 `frontend/e2e/post-list.spec.ts` 통과, T004 통과.
  - 구현 시 확인: `searchParams`를 읽는 검색창을 `Suspense` 안에 둬야 하는지 설치된 Next.js 문서(`frontend/node_modules/next/dist/docs/`)로 확인합니다.
  - 구현 시 확인: `next/form`으로 검색어를 비우고 제출하면 주소가 `/?field=<조건>&q=`가 되는지 확인합니다.
  - 구현 시 확인: `frontend/next.config.ts`의 `cacheComponents: true`로 이전 화면이 숨겨진 채 남습니다. 검색창의 `id`가 문서에 둘이 되거나, 뒤로 가기 뒤 검색창에 예전 값이 남지 않는지 확인합니다(`../follow-ups.md` 2026-12-18 항목과 같은 종류). 검색창 값이 주소와 다르면 PM에게 올립니다.
- [X] T009 [CB-US-10] `scripts/check.sh`를 실행해 exit code 0을 확인합니다.

**체크포인트**: CB-US-10이 "완료 정의 > 시나리오"를 모두 충족합니다.

## 4단계: 마무리

- [X] T010 quickstart.md의 시나리오와 자동 검증을 실행하고 결과를 `progress.md`에 남깁니다.
- [X] T011 docs ADR-0006의 확인 방법을 다시 실행합니다: `oapi-codegen/runtime`을 import하는 파일은 `*.gen.go`뿐입니다.
- [X] T012 docs ADR-0007의 확인 방법을 실행합니다: 테스트 파일과 `backend/internal/testdb/` 밖의 `backend/` 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다.

## 의존성과 실행 순서

- 준비 → CB-US-10 → 마무리
- T001 → T002, T003, T004(병렬).
- T002 → T005 → T006. T003 → T007. T006, T007 → T008 → T009.
- 시나리오 안에서: 테스트 → 모델 → 서비스 → 엔드포인트 → 화면 → 통합

## 완료 정의

<!-- 완료는 이 목록으로만 판정합니다. 각 항목은 실행한 명령과 출력(또는 그 요약과 exit code)을 증거로 남깁니다. "통과했다"는 말만으로는 완료로 보지 않습니다. -->

### 시나리오

- [X] 수용 시나리오마다 검증하는 테스트가 있고, 모두 통과합니다
- [X] 이 시나리오 단계의 작업이 모두 체크되어 있습니다
- [X] quickstart.md의 해당 시나리오를 실행해 기대 결과를 확인했습니다

### 기능

- [ ] 모든 시나리오가 "완료 정의 > 시나리오"를 충족합니다
- [ ] quickstart.md의 자동 검증 명령 `scripts/check.sh`가 exit code 0으로 끝납니다
- [ ] docs ADR-0004: `scripts/check.sh`의 "생성 코드가 원본(계약, SQL)과 맞는지 확인" 단계가 통과합니다(다시 생성해도 변경 없음)
- [ ] docs ADR-0006: `oapi-codegen/runtime`을 import하는 파일이 `*.gen.go`뿐입니다(T011)
- [ ] docs ADR-0007: 애플리케이션 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다(T012)
- [ ] 코드 리뷰의 발견 사항을 처리하고 progress.md에 남겼습니다
- [ ] QA가 통과를 보고했습니다
- [ ] 사용자가 완료를 확인했습니다
