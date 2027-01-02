# 진행 기록: 댓글

<!-- 역할 표는 바뀌면 고칩니다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않습니다. 규칙은 harness/roles/README.md. -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| PM | PM comments | local_39af6301-e3d2-45cd-bc49-2e40d7772493 | 2026-12-15 | 종료 |
| 구현 | 구현 comments | local_2b304311-c27d-49ae-9553-740c54c4b50f | 2026-12-15 | 종료 |
| QA | QA comments | local_00324c00-bb9b-44f8-8e56-d61d65bb4644 | 2026-12-15 | 종료 |
| 구현 | 하네스 총괄 | local_c09f9a8b-e809-47ef-a70a-13ffa9a2a454 | 2026-12-31 | 종료 |
| 구현 | 하네스 총괄 | local_c09f9a8b-e809-47ef-a70a-13ffa9a2a454 | 2026-12-31 | 종료 |
| 구현 | 하네스 총괄 | local_c09f9a8b-e809-47ef-a70a-13ffa9a2a454 | 2026-12-31 | 종료 |
| 구현 | 하네스 총괄 | local_c09f9a8b-e809-47ef-a70a-13ffa9a2a454 | 2026-12-31 | 종료 |

## 로그

<!--
형식: - <YYYY-MM-DD> [종류] 내용
종류: 리뷰 처리, 이슈, 에스컬레이션, 결정, 상태 변경
- 리뷰 처리: 출처 / 지적 / 판단(수용, 반려, 에스컬레이션)과 근거 / 반영(커밋 또는 파일) / 처리한 역할
- 결정: 결정한 사람 / 내용 요약 / 기록 위치(문서와 ID)
-->

- 2026-12-15 [결정] 사용자 / 기능 범위를 프로젝트 스펙의 CB-US-6(댓글 작성과 열람), CB-US-9(댓글 삭제)로 정함. P2의 나머지 CB-US-7, CB-US-8은 다음 기능 post-manage로 묶음 / 이 파일
- 2026-12-15 [상태 변경] 통합 방식은 PR 방식(AGENTS.md 선언), 기준 브랜치 `main`, 기능 브랜치 `feature/comments` / PM
- 2026-12-15 [상태 변경] 기능 명세 작성 시작 / PM
- 2026-12-15 [결정] 사용자 / 공백만 있는 댓글은 비어 있는 것으로 보고 저장은 입력한 그대로(PM 제안 채택) / spec.md CB-D-023, data-model.md Comment.body
- 2026-12-15 [결정] 사용자 / 운영 로그에는 관리자가 남의 게시글, 댓글을 삭제한 것만 남김(PM 제안 채택) / spec.md CB-D-024, data-model.md AdminLog
- 2026-12-15 [결정] 사용자 / 댓글 시안의 제안 문구 3개(방문자 입력창 안내, 삭제 팝업 제목과 설명)를 모두 채택 / plan.md 3절 "시안의 제안 문구"
- 2026-12-15 [결정] PM / 스펙이 정하지 않은 동작: 등록, 삭제 응답에 댓글 전체를 담아 상세를 다시 읽지 않음, 권한은 서버가 `canDelete`로 줌, 빈 입력은 안내 없이 포커스만, 댓글 0개는 목록 없이 "댓글 0", 팝업 기본 포커스 "취소", 운영 로그는 화면 없이 DB에만 / plan.md 3절
- 2026-12-15 [상태 변경] 기능 명세 초안 작성(plan.md, data-model.md, quickstart.md, tasks.md, contracts/comments.yaml 새 파일, openapi.yaml 경로 등록, common.yaml 설명). scratchpad에서 oapi-codegen으로 생성해 `go vet ./internal/api/` 통과, openapi-typescript 생성 확인 / PM
- 2026-12-15 [결정] 사용자 / 등록이나 삭제 중 세션이 만료되면(401) `/login?next=<상세 경로>`로 보내고, 로그인 뒤 상세로 돌아옴. 쓰던 댓글은 남기지 않음. "하던 작업"(CB-FR-037)을 상세 화면으로 봄(명세 리뷰 1회차 Q1) / plan.md 3절 "작성 중 세션 만료"
- 2026-12-15 [리뷰 처리] 명세 리뷰 1회차 / CRITICAL 0, HIGH 1, MEDIUM 2, LOW 2, Q 1 / E1(T002, T013이 AdminLog 필드를 인용하지 않고 T002가 제약을 다시 씀) 수용: 필드 인용으로 바꿈. F1(CB-US-6 표의 테스트 작업이 T007) 수용: T006으로. C1(quickstart 방문자 창이 4단계에서 로그인한 뒤 5단계에서 방문자 화면을 기대) 수용: 두 단계 순서를 바꿈. B1(US-9 1단계 DB 확인의 행이 모호) 수용: 본문으로 찾도록. C2(T012의 댓글 삭제 도우미가 T004에 없음) 수용: T004에 더함. Q1은 사용자 결정으로 해소. "구현 시 확인"의 TRUNCATE 건은 PostgreSQL의 `CASCADE`가 참조 테이블을 함께 비우고 `RESTART IDENTITY`가 그 시퀀스도 되돌리므로 T002에 그 사실과 목록 명시를 적음. curl의 `/api` 없는 백엔드 경로 건은 Next.js가 `/api/:path*`를 `/:path*`로 넘기고 기존 quickstart가 같은 경로를 쓰므로 반려 / plan.md, quickstart.md, tasks.md / PM
- 2026-12-15 [결정] 사용자 / 상태를 바꾸는 요청(댓글 등록, 삭제)의 응답으로 Client Component가 화면 목록을 바꾸는 것은 `frontend/AGENTS.md`의 "Client Component에서는 데이터를 가져오지 않습니다" 안으로 봄. 규칙 문구는 바꾸지 않음(명세 리뷰 2회차 Q1) / plan.md 3절 "응답에 댓글 전체"
- 2026-12-15 [리뷰 처리] 명세 리뷰 2회차 / CRITICAL 0, HIGH 0, MEDIUM 2, LOW 0, Q 1. 종료 조건 충족 / C1(응답별 화면 동작 일부에 검증 없음) 부분 수용: 삭제 중 401, 등록과 삭제의 500(`page.route`), 정수가 아닌 `postId`의 400을 T005, T006, T012에 더함. 403, 404 등록 응답은 500과 같은 처리라 따로 두지 않음. 게시글을 읽은 뒤 댓글 API가 404인 경우는 재현이 어려워 테스트하지 않고 T009 메모로 남김. B1(뒤로 가기로 돌아온 상세의 댓글 상태 미정) 수용: 떠나기 전 상태이고 조회수 그대로로 plan.md 3절 "목록의 댓글 수"에 정하고 T006에 단언 추가. Q1은 사용자 결정으로 해소. "구현 시 확인" 3건(클라이언트 캐시, 제목 포커스, 전각 공백)을 T009, T015, T008 메모로 옮김 / plan.md, tasks.md / PM
- 2026-12-15 [상태 변경] 명세 리뷰 종료, draft PR https://github.com/khghouse/loop-harness/pull/20 생성. 사용자 명세 검토 요청 / PM
- 2026-12-15 [결정] 사용자 / 명세 확정. 명세 확정 커밋 6d5eee48150fa6828ad1acfec3c0db08369668f6 / plan.md / PM
- 2026-12-15 [상태 변경] 구현 시작. 기능 브랜치 `feature/comments`, PR https://github.com/khghouse/loop-harness/pull/20, 명세 확정 커밋 6d5eee4 확인. 출발 상태의 `scripts/check.sh`는 Docker 데몬이 꺼져 있어 실패했고, 켠 뒤에는 "생성 코드가 원본과 맞는지 확인"에서 exit 1(PM이 고친 계약을 아직 생성하지 않음, T001 대상) / 구현
- 2026-12-15 [상태 변경] 1, 2단계(T001~T004) 완료. `go generate ./...`, `npm run generate:api`, `go vet ./...` 통과, `schema.gen.ts`에 `listComments` 등 10건. 마이그레이션 00003 goose `up`, `down`, `up` 통과(테스트 DB). 체크포인트 `scripts/check.sh` exit 0(백엔드 테스트 통과, Vitest 58 passed, E2E 34 passed) / 구현
- 2026-12-15 [상태 변경] QA 테스트 케이스 작성(qa-cases.md, QC-001~QC-027과 탐색 12개). 근거는 CB-US-6, CB-US-9 수용 시나리오, plan.md 3절, data-model.md, 계약, 시안. PM에게 스펙 밖 요구사항 확인 요청 / QA
- 2026-12-15 [이슈] 커밋 7a493ef에 QA가 아직 커밋하지 않은 `qa-cases.md`가 함께 들어감(`git add -A`). 이어서 그 커밋을 고치려던 `git commit --amend`가 그사이 QA가 만든 커밋 a0d275e를 덮었고, `git reset --soft a0d275e`와 `qa-cases.md` 재등록으로 되돌림. 작업 트리와 QA 커밋 내용은 그대로임. 이후 구현 커밋은 바꾼 파일만 지정해 올림 / 구현
- 2026-12-15 [상태 변경] 구현 중 판단(T009). (1) 목록의 `[n]`: 상세에서 바로 뒤로 가면 Next.js가 떠나기 전 목록을 그대로 다시 보여 `[n]`이 예전 값임을 확인함. 목록에서 `router.refresh()`를 부르면 `[n]`은 맞지만 앞으로 가기로 돌아온 상세가 다시 불려 조회수가 오름(탐색 E2E에서 3, CB-D-015 위반). 그래서 등록, 삭제 응답의 댓글 수를 메모리(`lib/comment-counts.ts`)에 두고 목록 행의 `[n]`(`app/comment-count.tsx`)이 그 값을 씀. 목록을 push, replace로 새로 그리면(`bfcacheId`가 바뀜) 서버 값이 최신이라 메모리 값을 지움. 쿼리만 바뀌는 이동(페이지 번호)은 지우지 않아, 그사이 남이 단 댓글 수가 그 행에만 늦게 보일 수 있음(코드에 `shortcut:` 메모). 브라우저 저장소는 쓰지 않음. 바로 뒤로 가기, 앞으로 가기 경로를 E2E에 더함. (2) 새로 들어와 서버가 새 목록을 주면(props가 바뀜) 댓글 상태와 입력을 그 목록으로 바꾸고, 뒤로 가기로 돌아오면 같은 props라 떠나기 전 상태가 남음. (3) 삭제 버튼 표시는 T006이 요구해 T009에서 넣었고, 누른 뒤 팝업은 T015에서 붙임. (4) IME 확인: CDP `Input.imeSetComposition`으로 498자 뒤 한글 조합 → 499자, 500자까지 정상, 500자에서 더 조합하면 늘지 않음. 실제 OS 입력기 확인은 아님. (5) `strings.TrimSpace`가 전각 공백(U+3000)을 공백으로 다루는 것을 T005 "ideographic space"로 확인. (6) 시안 값 중 토큰에 없던 것(팝업 가림막 색, 20px 제목, 입력창 line-height 1.6, 6px 버튼 모서리, 댓글 한 줄 열 너비)을 `@theme`에 더함 / 구현
- 2026-12-15 [상태 변경] 3단계 CB-US-6(T005~T010) 완료. `go test -run Comment ./internal/server/` ok(구현 전 6개 FAIL 확인), `npx playwright test e2e/comments.spec.ts` 7 passed(구현 전 6 failed 확인), 체크포인트 `scripts/check.sh` exit 0(Vitest 60 passed, E2E 41 passed) / 구현
- 2026-12-15 [상태 변경] 4단계 CB-US-9(T011~T016) 완료. `go test -run TestDeleteComment ./internal/server/` 구현 전 5개 FAIL 확인 뒤 ok. 삭제 E2E 5개 중 구현 전 4 failed(남의 댓글에 버튼이 없음은 T009에서 이미 충족), 구현 뒤 5 passed. 체크포인트 `scripts/check.sh` exit 0(Vitest 60 passed, E2E 46 passed). 구현 중 판단: 삭제와 운영 로그는 writable CTE 쿼리 하나(`DeleteComment`, 로그 여부는 인자, 지운 행 수 반환)이고 0행이면 404. 팝업은 네이티브 `<dialog>`의 `showModal`에 시안의 `role`, `aria-*`를 그대로 달았고, 요청 중에는 Esc도 막음. 404도 누른 버튼이 사라지므로 200과 같이 제목으로 포커스를 옮김. 403, 5xx, 네트워크 오류는 누른 삭제 버튼으로 포커스를 돌림 / 구현
- 2026-12-15 [상태 변경] 5단계 마무리(T017~T020) 완료. T017: quickstart.md 준비대로 `community_board_quickstart`를 마이그레이션하고 비운 뒤 서버 둘(8080, 3000)을 띄우고, 화면 가입, 관리자 변경, 데이터 넣기를 거쳐 CB-US-6 5단계와 CB-US-9 3단계를 Playwright 스크립트(브라우저 컨텍스트 넷: 1번 회원, 2번 회원, 관리자, 방문자)와 curl, psql로 따라감. 14개 확인 중 13개 PASS. 남은 하나(US-9 1단계 DB 확인)는 스크립트가 본문을 `left(body, 8)`로 잘라 "API로 쓴 댓"과 비교한 스크립트 오류이고, 다시 조회한 값은 지운 댓글 `t`, 나머지 `f`로 기대 결과와 같음. 자동 검증 `scripts/check.sh`는 4단계 체크포인트에서 exit 0. T018: `grep -rln oapi-codegen/runtime backend --include=*.go` → `backend/internal/api/server.gen.go`뿐. T019: 테스트 파일, `internal/testdb`, sqlc 생성 코드 `internal/db` 밖에서 `.Exec(`, `.Query(`, `.QueryRow(` 호출은 `server.gen.go`의 `r.URL.Query()`(SQL 아님)뿐. T020: `frontend/app`, `frontend/lib`, `frontend/proxy.ts`에서 `localStorage`, `sessionStorage`, `document.cookie` 검색 결과 없음 / 구현
- 2026-12-15 [리뷰 처리] 코드 리뷰 1회차(6d5eee4..f73e45d) / CRITICAL 0, HIGH 0, MEDIUM 0, LOW 0, Q 0. 발견 사항 없음. 리뷰어가 남긴 [검증 필요] 1건(401 뒤 `router.push`와 `router.refresh()`가 숨긴 상세를 다시 불러 조회수를 올리는지)을 탐색 E2E로 확인함: 로그인 화면으로 갈 때는 조회수 그대로이나, 거기서 뒤로 가면 상세 API가 다시 불려 조회수가 1 오름(CB-D-015 위반). `refresh`를 빼면 조회수는 맞지만 로그인 화면 머리글에 닉네임이 남음. 그래서 401이면 `router.replace`로 상세 기록을 로그인 화면으로 바꾸고 `refresh`는 그대로 둠. 뒤로 가기는 상세 앞 화면(목록)으로 감. 명세는 401 뒤 기록을 정하지 않았고 `/login?next=<상세 경로>`와 로그인 뒤 상세 복귀는 그대로임. 등록과 삭제의 세션 만료 E2E에 "머리글 방문자, 뒤로 가도 조회수 그대로" 단언을 더해 고치기 전 2 failed(Expected 2, Received 3 등) 확인 뒤, 고친 뒤 `e2e/comments.spec.ts` 12 passed / `frontend/app/posts/[postId]/comments.tsx`, `frontend/e2e/comments.spec.ts` / 구현
- 2026-12-15 [리뷰 처리] 코드 리뷰 2회차(리뷰 뒤 코드 변경, f73e45d..bd6309e, harness ADR-0021) / CRITICAL 0, HIGH 0, MEDIUM 0, LOW 0, Q 0. 발견 사항 없음으로 코드 리뷰 종료. 리뷰받은 범위는 6d5eee4..bd6309e. bd6309e에서 `scripts/check.sh` exit 0(Vitest 60 passed, E2E 46 passed) / 구현
- 2026-12-15 [이슈] QA-001 댓글 삭제 팝업의 배경 가림이 시안과 다름(CB-D-011, 시안 ModalDeleteComment, qa-cases QC-027) / 재현: 회원으로 `/posts/1`에서 자기 댓글의 "삭제"를 누름(1280x720) / 기대: 시안처럼 머리글은 흰색으로 두고 머리글 아래 본문 영역만 `rgba(17,20,26,0.55)`로 어둡게 하며 팝업은 그 영역 가운데(y=320) / 실제: `<dialog>`의 `::backdrop`이 머리글까지 덮고 팝업이 화면 가운데(y=265) / 차단 아님(시각 차이). 이 기능에서 고칠지 PM이 정함. 시안의 합성 방식에서 생긴 차이인지도 PM이 판단 / QA
- 2026-12-15 [에스컬레이션] QA Q1 댓글 입력이 500자일 때 맨 앞에 글자를 치면 그 글자가 들어가고 끝 글자가 잘림(글자 수 500 유지). data-model "넘는 부분은 잘라 냄"이 어느 부분을 자를지 정하지 않음. 그대로 둘지 PM 판단 요청(qa-cases QC-006) / QA
- 2026-12-15 [상태 변경] QA 1회차(9ea3bc7, CI run 49545548674 통과 확인) / QC-001~QC-026 통과, QC-027 실패(QA-001, 차단 아님). 수용 시나리오 케이스는 모두 통과. 탐색 일부 미확인(qa-cases "1회차 탐색"). 판정: 차단 결함 없음, QA-001과 Q1은 PM 결정 대기 / QA
- 2026-12-16 [결정] 사용자 / QA-001: 삭제 팝업이 머리글까지 덮고 화면 가운데인 앱 동작을 그대로 둠. 시안이 머리글을 덮지 않은 것은 합성에서 생긴 모양으로 봄. 게시글 삭제 팝업(post-manage)에도 같게 적용 / spec.md CB-D-025 / PM
- 2026-12-16 [결정] PM / QA Q1: 500자에서 앞에 글자를 치면 끝 글자가 잘리는 동작을 그대로 둠. data-model "넘는 부분은 잘라 냄"의 범위 안이고, post-writing의 제목과 내용(`limitChars`, 앞에서부터 남김)과 같은 동작임 / 코드 변경 없음 / PM
- 2026-12-16 [결정] PM / 구현 판단(bd6309e): 등록, 삭제 중 401이면 `router.replace`로 로그인 화면에 감. 로그인 화면에서 뒤로 가면 상세가 아니라 그 앞 화면으로 감. CB-D-015와 CB-FR-037을 지키는 범위로 받아들임 / 코드 변경 없음 / PM
- 2026-12-16 [상태 변경] QA 1회차 최종 판정(9ea3bc7): 통과. QC-001~QC-027 통과(QC-027은 CB-D-025로 다시 판정, QA-001은 결함 아님), Q1은 PM 결정대로 그대로 둠. 미확인이던 탐색 6개를 확인했고 결함 없음. 남은 미확인: 실제 OS 한글 입력기(CDP 조합 입력으로는 확인). 차단 결함 없음 / QA
- 2026-12-16 [상태 변경] 사용자 완료 확인. QA 1회차 통과(9ea3bc7, 3b83770 기록). 기능 완료, 역할 표 모두 종료 / tasks.md 완료 정의 / PM
- 2026-12-31 [상태 변경] 탐색 결함 9 수정 시작. 출처: 브랜치 `qa/explore1`(`20937c8`)의 `docs/specs/community-board/qa/explore1.md` 결함 9. 사용자 결정 2026-12-31(먼저 고칠 결함에 넣음, 차단 아님). 글 삭제 팝업(post-manage)도 같은 컴포넌트라 여기에 함께 기록함. 수정 브랜치 `fix/dialog-after-back`, worktree `.claude/worktrees/fix-dialog-after-back`, 수정 base `1f5f61f` / 구현
- 2026-12-31 [이슈 처리] 삭제 팝업을 연 채 뒤로 갔다가 앞으로 오면 팝업이 배경 없는 상자로 남고 Esc로 닫히지 않음(plan.md 3절 "삭제 버튼과 팝업", CB-D-025) / 원인: Next.js가 떠난 화면을 Activity로 숨겨 `<dialog>`의 `open` 속성이 남는데, 돌아오면 모달 상태는 아님. 숨은 동안에는 React가 ref를 비우므로(설치된 react-dom의 `disappearLayoutEffects`) 늦게 온 삭제 응답의 `close()`도 팝업에 닿지 않음 / 수정: `confirm-dialog.tsx`가 숨겨질 때 팝업을 닫음. 댓글과 글 팝업에 함께 적용됨 / 재현: E2E "삭제 팝업을 연 채 뒤로 갔다가 앞으로 오면 팝업이 닫혀 있고 다시 열 수 있다"를 댓글(응답을 기다리다 떠나는 경우 포함)과 글에 하나씩 더함. 고치기 전 코드에서 둘 다 실패하고, 고친 뒤 3번씩 모두 통과함 / 구현
- 2026-12-31 [상태 변경] 커밋 전 같은 코드에서 `scripts/check.sh` exit 0(Vitest 101건, E2E 87건) / 구현
- 2026-12-31 [상태 변경] draft PR https://github.com/khghouse/loop-harness/pull/48, 커밋 `b15dfd6` / 구현
- 2026-12-31 [리뷰 처리] 코드 리뷰(탐색 결함 9 수정분, 범위 `1f5f61f..b15dfd6`) / CRITICAL 0, HIGH 0, MEDIUM 1, LOW 1, Q 0. 종료 조건 충족 / B1(삭제를 확정하고 떠났다가 응답 전에 돌아와 다른 댓글의 "삭제"를 누르면 두 버튼이 꺼진 팝업이 열리고, 앞 요청의 응답이 그 팝업을 닫음) 수용: 앞 요청이 끝날 때까지 새 팝업을 열지 않음. 글 팝업도 같음. "삭제" 버튼을 `disabled`로 두면 실패 응답 뒤 그 버튼으로 포커스를 돌리지 못해 여는 함수에서 막음. E2E "댓글 삭제를 확정하고 떠났다가 응답 전에 돌아와도 잠긴 팝업이 뜨지 않는다"가 고치기 전에 실패하고 고친 뒤 3번 통과함. T1(글 테스트가 뒤로 간 뒤 주소만 확인함) 수용: 목록의 글 링크가 보일 때까지 기다림 / 구현
- 2026-12-31 [상태 변경] 리뷰 반영 뒤 `scripts/check.sh` exit 0(Vitest 101건, E2E 88건). 역할 표의 이 수정 행을 "종료"로 바꿈. 머지는 사용자 / 구현
- 2026-12-31 [상태 변경] 탐색 결함 2 수정 시작. 출처: 브랜치 `qa/explore1`(`20937c8`)의 `docs/specs/community-board/qa/explore1.md` 결함 2. 사용자 결정 2026-12-31(고칠 결함에 넣음, 차단 아님). 수정 브랜치 `fix/stale-comment-count`, worktree `.claude/worktrees/fix-stale-comment-count`, 수정 base `c929664` / 구현
- 2026-12-31 [이슈 처리] 한 번 연 글은 정렬, 페이지, 검색으로 목록을 새로 받아도 `[n]`이 예전 값임(CB-FR-001, CB-FR-040, CB-D-013, data-model.md "계산 값") / 원인: 상세에서 본 수를 메모리에 두고 목록 값보다 늘 앞세우는데, 쿼리만 바뀌는 이동은 `bfcacheId`가 그대로라 이 값을 지우지 않음(2026-12-15 T009 기록의 한계) / 수정: 지우지 않고, 응답 객체를 처음 본 차례로 비교해 목록과 상세 가운데 나중에 받은 수를 씀(`lib/comment-counts.ts`). `CommentCountReset`과 `bfcacheId` 비교는 없앰. 삭제 팝업은 전처럼 상세에 보이는 수를 씀 / 재현: E2E "한 번 연 글도 목록을 새로 받으면 그사이 남이 바꾼 댓글 수가 보인다"가 고치기 전 실패, 고친 뒤 3번 통과. 같은 흐름을 프로덕션 빌드에서 임시 테스트로 3번 통과(커밋하지 않음) / 구현
- 2026-12-31 [상태 변경] 커밋 전 같은 코드에서 `scripts/check.sh` exit 0(Vitest 102건, E2E 91건) / 구현
- 2026-12-31 [상태 변경] draft PR https://github.com/khghouse/loop-harness/pull/50, 커밋 `36337b3` / 구현
- 2026-12-31 [리뷰 처리] 코드 리뷰(탐색 결함 2 수정분, 범위 `c929664..36337b3`) / CRITICAL 0, HIGH 0, MEDIUM 0, LOW 0, Q 0. 종료 조건 충족 / 리뷰어가 수정 전부터 있던 드문 경우 두 가지를 알림: (1) 등록 응답이 상세가 숨은 동안 오면 차례가 상세가 다시 보일 때 매겨져, 그사이 받은 목록이 더 적은 수를 보일 수 있음. (2) 보존 한도를 넘어 버려진 상세로 뒤로 가면 자기가 단 댓글이 빠진 수가 보이고 `[n]`도 그 값이 됨. 이 수정의 범위 밖이라 고치지 않음. 브라우저로 확인하지 않음 / 목록 데이터를 프리페치하게 바꾸면 "처음 본 차례" 전제가 깨지므로 그때 다시 볼 것 / 구현
- 2026-12-31 [상태 변경] 역할 표의 이 수정 행을 "종료"로 바꿈. `post-manage/plan.md` 3절 "목록의 댓글 수와의 관계"의 "목록을 새로 그리면 지워집니다"가 코드와 달라져 사용자에게 올림. 머지는 사용자 / 구현
- 2026-12-31 [상태 변경] 탐색 결함 3과 질문 4 수정 시작. 출처: 브랜치 `qa/explore1`(`20937c8`)의 `docs/specs/community-board/qa/explore1.md` 결함 3, 질문 4. 사용자 결정 2026-12-31(결함 3은 고침, 차단 아님. 질문 4는 등록을 기다리며 이어 쓴 댓글을 지우지 않음). 수정 브랜치 `fix/late-comment-response`, worktree `.claude/worktrees/fix-late-comment-response`, 수정 base `c929664` / 구현
- 2026-12-31 [이슈 처리] 등록 응답이 늦게 오면 그사이 지운 댓글이 다시 보임(CB-FR-040, CB-US-9 수용 시나리오 1) / 원인: 응답의 댓글 전체로 화면 목록을 그대로 덮음. 반대로 삭제 응답이 늦으면 그사이 등록한 댓글이 화면에서 사라짐(재현 테스트로 확인) / 수정: 요청을 보낼 때의 목록과 지금 목록을 비교해, 그사이 빠진 댓글은 응답에서도 빼고 그사이 생긴 댓글은 남김(`lib/merge-items.ts`). 요청이 겹치지 않으면 전처럼 응답 그대로임. 질문 4: 입력이 보낸 내용 그대로일 때만 비움. 이어 썼으면 보낸 부분까지 모두 남김 / 재현: E2E "등록 응답이 늦게 와도 그사이 지운 댓글이 다시 보이지 않고 이어 쓴 글이 남는다", "삭제 응답이 늦게 와도 그사이 등록한 댓글이 남는다"가 고치기 전 실패, 고친 뒤 3번씩 통과 / 구현
- 2026-12-31 [상태 변경] 커밋 전 같은 코드에서 `scripts/check.sh` exit 0(Vitest 104건, E2E 92건) / 구현
- 2026-12-31 [상태 변경] draft PR https://github.com/khghouse/loop-harness/pull/51, 커밋 `625562d` / 구현
- 2026-12-31 [결정] 사용자 / 등록을 기다리며 이어 썼으면 이미 등록된 앞부분은 빼고 이어 쓴 부분만 남김. 앞을 고쳐 썼으면 모두 남김(코드 리뷰 Q1) / `frontend/app/posts/[postId]/comments.tsx`
- 2026-12-31 [리뷰 처리] 코드 리뷰(탐색 결함 3과 질문 4 수정분, 범위 `c929664..625562d`) / CRITICAL 0, HIGH 0, MEDIUM 1, LOW 1, Q 1. 종료 조건 충족 / B1(등록 응답을 기다리는 동안 방금 등록한 댓글이 다른 응답으로 보여 그것을 지우면, 늦게 온 등록 응답이 다시 보이게 함) 수용: 지운 댓글의 ID를 모아 등록 응답에서 뺌. E2E "등록 응답이 늦게 와도 방금 등록하고 지운 댓글이 다시 보이지 않는다"가 고치기 전 실패, 고친 뒤 3번 통과. S1(plan.md 3절 "등록"의 "입력창을 비웁니다"가 코드와 다름) 에스컬레이션: 명세 문구라 사용자에게 올림. Q1은 위 사용자 결정으로 해소. MEDIUM 이하만 반영해 다시 리뷰받지 않음(harness ADR-0021) / 구현
- 2026-12-31 [상태 변경] 리뷰 반영 뒤 `scripts/check.sh` exit 0(Vitest 104건, E2E 93건). 역할 표의 이 수정 행을 "종료"로 바꿈. 머지는 사용자 / 구현
- 2026-12-31 [상태 변경] PR 50(결함 2) 머지 뒤 `origin/main`(`70939ef`)을 합침. 충돌은 이 파일의 역할 표와 로그뿐이라 두 기록을 모두 남김 / 구현
- 2026-12-31 [상태 변경] 탐색 결함 4 수정 시작. 출처: 브랜치 `qa/explore1`(`20937c8`)의 `docs/specs/community-board/qa/explore1.md` 결함 4. 사용자 결정 2026-12-31(고침, 차단 아님). 글 삭제(post-manage)도 고치지만 여기에 함께 기록함. 수정 브랜치 `fix/comment-on-deleted-post`, worktree `.claude/worktrees/fix-comment-on-deleted-post`, 수정 base `663ae0b` / 구현
- 2026-12-31 [이슈 처리] 글 삭제와 댓글 등록이 겹치면 지운 글에 게시됨 댓글이 남음(plan.md 3절 "검사 순서와 응답", CB-FR-022) / 원인: 등록과 삭제가 서로 기다리지 않음. (1) 삭제가 끝나기 전의 등록은 삭제 전 글을 보고 넣음. (2) 등록이 끝나기 전의 삭제는 그 댓글을 보지 못함 / 수정: 등록은 게시글 행을 `FOR SHARE`로 잠그고 읽고, 글 삭제는 트랜잭션에서 게시글 행을 먼저 잠근 뒤(`LockPost`) 지움. 등록 쪽 잠금만으로는 (2)가 남는 것을 테스트로 확인함(삭제 쿼리가 기다리는 동안 생긴 댓글은 그 쿼리에 보이지 않음). 트랜잭션은 `members.go`, `sessions.go`처럼 핸들러에 둠 / 재현: `TestCreateComment_WhilePostDeleting`, `TestDeletePost_WhileCommentCreating`이 고치기 전 실패, 고친 뒤 10번씩 통과 / 구현
- 2026-12-31 [에스컬레이션] `post-manage/plan.md` 3절 "삭제와 운영 로그"의 "쿼리 하나(writable CTE)로 두어 트랜잭션이나 새 패키지를 만들지 않습니다"가 이 수정과 달라짐. 문구를 고칠지 사용자에게 올림 / 구현
- 2027-01-01 [상태 변경] 커밋 전 같은 코드에서 `scripts/check.sh` exit 0(Go 테스트 통과, Vitest 105건, E2E 94건) / 구현
- 2027-01-01 [결정] 사용자 / `post-manage/plan.md` 3절 "삭제와 운영 로그"와 4절 표를 이 수정에 맞게 고침(위 에스컬레이션 해소) / `../post-manage/plan.md`
- 2027-01-01 [상태 변경] draft PR https://github.com/khghouse/loop-harness/pull/53, 커밋 `68ce7e2` / 구현
- 2027-01-02 [결정] 사용자 / 핸들러 하나에서 끝나는 트랜잭션은 핸들러에 둠(코드 리뷰 Q1). `internal/<도메인>` 패키지는 도메인 로직이 핸들러 하나를 넘어설 때만 만듦. 가입과 로그인이 이미 이렇게 되어 있었음 / `backend/AGENTS.md`
- 2027-01-02 [리뷰 처리] 코드 리뷰(탐색 결함 4 수정분, 범위 `663ae0b..68ce7e2`) / CRITICAL 0, HIGH 0, MEDIUM 0, LOW 2, Q 1. 종료 조건 충족 / C1(운영 로그 주석이 트랜잭션을 시작하는 코드 위에 남음) 수용: `q.DeletePost` 바로 위로 옮김. D1(`post-manage/plan.md`의 "최종 갱신"이 예전 날짜) 수용: 고침. Q1은 위 사용자 결정으로 해소. LOW만 반영해 다시 리뷰받지 않음(harness ADR-0021) / 구현
- 2027-01-02 [상태 변경] 리뷰 반영 뒤 `scripts/check.sh` exit 0(Go 테스트 통과, Vitest 105건, E2E 94건). 역할 표의 이 수정 행을 "종료"로 바꿈. 머지는 사용자 / 구현
