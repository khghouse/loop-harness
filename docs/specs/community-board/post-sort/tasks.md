# 작업: 게시글 정렬

- 입력: plan.md, data-model.md, quickstart.md, ../spec.md, ../contracts/

## 형식

`- [ ] T001 [P] [<PREFIX>-US-N] 설명과 파일 경로`

- `[P]`: 다른 파일을 다루고 앞선 작업에 의존하지 않아 병렬로 할 수 있습니다.
- `[<PREFIX>-US-N]`: 이 작업이 속한 시나리오. 시나리오 단계의 작업에만 붙입니다.
- 필드 제약을 구현하는 작업은 `data-model.md`의 `<엔티티>.<필드>`를 적습니다.

## 1단계: 준비

- [X] T001 계약 `GET /posts`의 `sort`(PM이 명세에 반영함)로 코드를 다시 생성합니다. 백엔드는 `go generate ./...`, 프론트엔드는 `npm run generate:api`. 생성된 `ListPostsParams`에 `Sort`가 있고 `PostSort` 타입이 생겼는지 확인합니다. 이 시점에는 기존 테스트가 모두 통과해야 합니다(새 쿼리는 선택이라 기존 동작은 그대로). `backend/internal/api/`, `frontend/lib/api/schema.gen.ts`

## 2단계: 기반

이 기능에는 기반 작업이 없습니다. 테이블 변경이 없습니다.

## 3단계: CB-US-11 게시글 정렬 (P3)

- 목표: 누구나 목록을 최신순(기본), 조회순, 댓글순으로 정렬하고, 검색과 페이지 이동에서도 고른 정렬이 이어집니다.
- 단독 테스트: 조회수와 댓글 수가 서로 다른 게시글을 넣고 각 정렬 결과를 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-11 시나리오 1 | `backend/internal/server/posts_test.go`: `TestListPosts_SortLatest`. `frontend/e2e/post-sort.spec.ts`: "정렬을 고르지 않으면 최신순으로 보인다" | T002, T004 |
| CB-US-11 시나리오 2 | `backend/internal/server/posts_test.go`: `TestListPosts_SortViews`. `frontend/e2e/post-sort.spec.ts`: "조회순을 고르면 조회수가 많은 글부터 보인다" | T002, T004 |
| CB-US-11 시나리오 3 | `backend/internal/server/posts_test.go`: `TestListPosts_SortComments`, `TestListPosts_SortWithSearchAndPaging`. `frontend/e2e/post-sort.spec.ts`: "댓글순을 고른 채 검색해도 댓글 수가 많은 글부터 보인다", "댓글순을 고른 채 다음 페이지로 가도 댓글 수가 많은 글부터 보인다" | T002, T004 |

### 테스트

<!-- 구현보다 먼저 작성하고, 실패하는 것을 확인합니다. -->

- [X] T002 [P] [CB-US-11] `GET /posts` 정렬 핸들러 테스트를 씁니다. 각 테스트는 `httptest`로 실제 요청을 보내고 테스트 DB를 씁니다. 데이터는 quickstart.md "준비"의 표처럼 작성 시각, 조회수, 댓글 수(삭제된 댓글 포함)가 서로 다른 글과, 조회수가 같은 글 둘, 댓글 수가 같은 글 둘을 넣습니다.
  - `TestListPosts_SortLatest`: `sort`가 없을 때와 `sort=latest` → 같은 결과, Post.createdAt 내림차순, 같으면 Post.id 내림차순(시나리오 1).
  - `TestListPosts_SortViews`: `sort=views` → Post.viewCount 내림차순. 조회수가 같은 두 글은 최신순(data-model.md 정렬 조건 "순서 규칙").
  - `TestListPosts_SortComments`: `sort=comments` → 삭제되지 않은 댓글 수 내림차순. 삭제된 댓글만 많은 글은 0개로 셉니다. 댓글 수가 같은 두 글은 최신순. 응답의 `commentCount`가 순서와 맞습니다.
  - `TestListPosts_SortWithSearchAndPaging`: 검색에 맞는 글 21개(댓글 수가 서로 다름)와 맞지 않는 글 몇 개(댓글이 더 많음) → `field=title&q=<검색어>&sort=comments`의 1페이지 20개, 2페이지 1개, `totalPages` 2. 두 페이지를 이으면 댓글 수 내림차순이고 같은 글이 두 번 나오거나 빠지지 않습니다. 맞지 않는 글은 없습니다(시나리오 3, CB-FR-007). 삭제된 글은 빠집니다.
  - `TestListPosts_InvalidSort`: `sort=popular`, `sort=`, `sort=VIEWS` → 모두 400과 `Error` JSON(data-model.md 정렬 조건.sort). 검색어가 있어도 같습니다.
  - `backend/internal/server/posts_test.go`
- [X] T003 [P] [CB-US-11] 화면의 주소 읽기와 목록 주소 만들기 단위 테스트를 씁니다(data-model.md 정렬 조건.sort).
  - 읽기: `sort`가 세 값이면 그 값, 없음, 다른 값, 여러 번이면 `latest`(plan.md 3절 "화면이 주소를 읽는 법").
  - 목록 주소: 최신순이면 `sort`가 없고, 조회순, 댓글순이면 `sort`가 붙습니다. 검색 상태, 페이지와 함께 붙고, 다시 읽으면 같은 값입니다. 검색하지 않는 정렬 주소(예: "전체 목록 보기"의 `/?sort=views`)와 정렬 링크의 1페이지 주소(`page` 없음)를 만듭니다(plan.md 3절 "주소의 정렬", "정렬 줄", "정렬 유지"). 기존 검색 주소 테스트는 최신순으로 그대로 통과해야 합니다.
  - `frontend/lib/params.test.ts`
- [X] T004 [P] [CB-US-11] 게시글 정렬 E2E를 씁니다. quickstart.md "준비"와 같은 성격의 글(조회수, 댓글 수가 서로 다르고 같은 값이 있는 글)을 넣습니다. 첫 화면은 `page.goto("/")`로 열고, 그 뒤 정렬은 정렬 줄의 링크를, 검색은 검색창을, 페이지 이동은 페이지 링크를 눌러 합니다(harness ADR-0026).
  - "정렬을 고르지 않으면 최신순으로 보인다": 첫 화면 → 최신순 순서, 정렬 줄의 "최신순"에 `aria-current="true"`.
  - "조회순을 고르면 조회수가 많은 글부터 보인다": "조회순" → 주소에 `sort=views`, 조회수 내림차순, 같은 조회수는 최신순, "조회순"에 `aria-current="true"`.
  - "댓글순을 고르면 댓글 수가 많은 글부터 보인다": "댓글순" → 주소에 `sort=comments`, 삭제되지 않은 댓글 수 내림차순.
  - "댓글순을 고른 채 검색해도 댓글 수가 많은 글부터 보인다": "댓글순" → 검색창에서 "제목"과 검색어로 검색 → 주소에 `sort=comments`, `field`, `q`, 검색 결과가 댓글 수 내림차순. 이어서 "최신순" → 같은 검색의 최신순, 주소에 `sort` 없음, `page` 없음.
  - "댓글순을 고른 채 다음 페이지로 가도 댓글 수가 많은 글부터 보인다": 글 21개 이상 → "댓글순" → "2페이지" → 주소에 `sort=comments`와 `page=2`, 1페이지에 이어지는 댓글 수 순서. 검색 결과의 2페이지도 같습니다. 이어서 2페이지에서 "조회순" → 주소에 `page` 없음, 1페이지 조회순(plan.md 3절 "정렬 줄").
  - "목록 안의 안내 링크는 정렬을 이어 간다": 조회순인 채 결과가 없는 검색 → 정렬 줄이 보이고 "조회순" 선택 → "전체 목록 보기" → 주소 `/?sort=views`, 조회순 목록. 댓글순인 채 마지막 페이지를 넘는 주소는 준비 단계로 `page.goto`로 열고 정렬 줄이 보이고 "댓글순" 선택 → "첫 페이지로" → `/?sort=comments`(CB-D-029).
  - "게시글이 없어도 정렬 줄이 보인다": 글이 없는 DB → 첫 화면에 정렬 줄과 "최신순" 선택 → "조회순" → 게시글 없음 안내와 "조회순" 선택(plan.md 3절 "정렬 줄").
  - "로그인한 뒤 돌아오면 고른 정렬이다": 방문자로 댓글순 → 머리글 "로그인" → 로그인 → 주소 `/?sort=comments`, 댓글순 목록(CB-D-029).
  - "목록을 떠났다가 돌아오면 최신순이다": 댓글순 → 글 제목 → 상세의 "목록으로" → 주소 `/`, 최신순. 댓글순 → 머리글 "COMMUNITY" → 최신순(CB-D-029).
  - "뒤로 가기를 하면 그 주소의 정렬로 보인다": 댓글순 → 글 제목 → `page.goBack()` → 댓글순 목록, "댓글순" 선택. 조회순 → 댓글순 → `page.goBack()` → 조회순 목록, "조회순" 선택.
  - "글을 등록한 뒤 뒤로 가기를 하면 글쓰기를 누른 목록의 정렬이다": 로그인한 회원(준비 단계 지름길)으로 댓글순 → "글쓰기" → 제목과 내용 입력 → "등록" → 새 글 상세 → `page.goBack()` → 주소 `/?sort=comments`, 댓글순 목록, "댓글순" 선택, 새 글은 댓글 수 순서의 자리. 이어서 "최신순" → 새 글이 맨 위(CB-D-029, CB-US-5 시나리오 1).
  - "정렬 값이 잘못되면 최신순이다": 준비 단계로 `page.goto("/?sort=popular")`, `page.goto("/?sort=views&sort=comments")` → 최신순, "최신순" 선택.
  - `frontend/e2e/post-sort.spec.ts`. 데이터 준비 함수가 더 필요하면 `frontend/e2e/db.ts`(예: 조회수를 정해 글 넣기)

### 구현

<!-- 순서: 모델 → 서비스 → 엔드포인트 → 화면 → 통합 -->

- [X] T005 [CB-US-11] 목록 쿼리의 순서를 data-model.md 정렬 조건 "순서 규칙"대로 정렬 값에 따라 정합니다. 댓글 수는 지금 목록이 세는 값(삭제되지 않은 댓글)과 같아야 합니다. 개수 쿼리와 검색 조건은 바꾸지 않습니다(plan.md 3절 "목록과 페이지 수"). sqlc로 생성합니다. `backend/db/queries/posts.sql`, `backend/internal/db/`
- [X] T006 [CB-US-11] `ListPosts` 핸들러가 data-model.md 정렬 조건.sort를 검사하고(세 값이 아니면 400, 없으면 `latest`) 목록 쿼리에 넘깁니다. 검증: T002 통과. `backend/internal/server/posts.go`
  - 구현 시 확인: 생성된 코드가 `sort`의 enum 검사와 계약의 `default`를 적용하지 않는다고 보고 핸들러가 직접 합니다(`field`와 같음). 생성 코드가 먼저 400을 주면 그 응답도 `Error` JSON인지 확인합니다.
- [X] T007 [CB-US-11] 주소의 `sort` 읽기(data-model.md 정렬 조건.sort, plan.md 3절 "화면이 주소를 읽는 법")와 목록 주소 도우미에 정렬을 더합니다(plan.md 3절 "주소의 정렬"). 검증: T003 통과. `frontend/lib/params.ts`
- [X] T008 [CB-US-11] 목록 화면에 정렬을 붙입니다.
  - 정렬 줄: `Main.dc.html`의 `nav aria-label="정렬"`을 검색창 아래, 글쓰기 버튼과 같은 줄 왼쪽에 둡니다. 고른 정렬 표시와 링크 주소는 plan.md 3절 "정렬 줄"입니다. 화면 상태 네 가지 모두에서 보입니다. `page.tsx`의 "정렬 자리는 다른 기능에서 채운다" 주석을 지웁니다. `frontend/app/sort-nav.tsx`, `frontend/app/page.tsx`
  - API 호출: 읽은 정렬을 `sort`로 넘깁니다. `frontend/app/page.tsx`
  - 정렬 유지: 검색창의 숨긴 `sort`, 페이지 이동 링크, "첫 페이지로", "전체 목록 보기"가 plan.md 3절 "정렬 유지"대로 정렬을 이어 갑니다. 상세의 "목록으로", 머리글, 글 작성의 "취소", 삭제 뒤 이동은 바꾸지 않습니다. `frontend/app/search-form.tsx`, `frontend/app/pagination.tsx`, `frontend/app/page.tsx`
  - 시각: 시안의 정렬 링크 크기, 색, 간격, 체크 아이콘을 토큰으로 맞춥니다(plan.md 3절 "시각").
  - 검증: 기존 `frontend/e2e/post-list.spec.ts`, `frontend/e2e/post-search.spec.ts` 통과, T004 통과.
  - 구현 시 확인: 정렬 줄이 `searchParams`를 읽으면 `Suspense` 안에 둬야 하는지 설치된 Next.js 문서(`frontend/node_modules/next/dist/docs/`)로 확인합니다.
  - 구현 시 확인: `frontend/next.config.ts`의 `cacheComponents: true`로 이전 화면이 숨겨진 채 남습니다. 뒤로 가기 뒤 정렬 줄의 선택과 검색창의 숨긴 `sort`가 그 주소의 값인지 확인합니다. 다르면 PM에게 올립니다.
- [X] T009 [CB-US-11] `scripts/check.sh`를 실행해 exit code 0을 확인합니다.

**체크포인트**: CB-US-11이 "완료 정의 > 시나리오"를 모두 충족합니다.

## 4단계: 마무리

- [ ] T010 quickstart.md의 시나리오와 자동 검증을 실행하고 결과를 `progress.md`에 남깁니다.
- [ ] T011 docs ADR-0006의 확인 방법을 다시 실행합니다: `oapi-codegen/runtime`을 import하는 파일은 `*.gen.go`뿐입니다.
- [ ] T012 docs ADR-0007의 확인 방법을 실행합니다: 테스트 파일과 `backend/internal/testdb/` 밖의 `backend/` 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다.

## 의존성과 실행 순서

- 준비 → CB-US-11 → 마무리
- T001 → T002, T003, T004(병렬).
- T002 → T005 → T006. T003 → T007. T006, T007 → T008 → T009.
- 시나리오 안에서: 테스트 → 모델 → 서비스 → 엔드포인트 → 화면 → 통합

## 완료 정의

<!-- 완료는 이 목록으로만 판정합니다. 각 항목은 실행한 명령과 출력(또는 그 요약과 exit code)을 증거로 남깁니다. "통과했다"는 말만으로는 완료로 보지 않습니다. -->

### 시나리오

- [X] 수용 시나리오마다 검증하는 테스트가 있고, 모두 통과합니다
- [X] 이 시나리오 단계의 작업이 모두 체크되어 있습니다
- [ ] quickstart.md의 해당 시나리오를 실행해 기대 결과를 확인했습니다

### 기능

- [ ] 모든 시나리오가 "완료 정의 > 시나리오"를 충족합니다
- [ ] quickstart.md의 자동 검증 명령 `scripts/check.sh`가 exit code 0으로 끝납니다
- [ ] docs ADR-0004: `scripts/check.sh`의 "생성 코드가 원본(계약, SQL)과 맞는지 확인" 단계가 통과합니다(다시 생성해도 변경 없음)
- [ ] docs ADR-0006: `oapi-codegen/runtime`을 import하는 파일이 `*.gen.go`뿐입니다(T011)
- [ ] docs ADR-0007: 애플리케이션 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다(T012)
- [ ] 코드 리뷰의 발견 사항을 처리하고 progress.md에 남겼습니다
- [ ] QA가 통과를 보고했습니다
- [ ] 사용자가 완료를 확인했습니다
