# 진행 기록: 게시글 관리

<!-- 역할 표는 바뀌면 고칩니다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않습니다. 규칙은 harness/roles/README.md. -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| PM | PM post-manage | local_dc4710dc-7091-4be4-ad49-11716c35f232 | 2026-12-16 | 진행 중 |
| 구현 | 구현 post-manage | local_06555a0c-7d62-4caa-91ff-3c743e4a3357 | 2026-12-16 | 진행 중 |
| QA | QA post-manage | local_a888ca6d-deca-45d5-9b3d-9824aad339a9 | 2026-12-16 | 진행 중 |

## 로그

<!--
형식: - <YYYY-MM-DD> [종류] 내용
종류: 리뷰 처리, 이슈, 에스컬레이션, 결정, 상태 변경
- 리뷰 처리: 출처 / 지적 / 판단(수용, 반려, 에스컬레이션)과 근거 / 반영(커밋 또는 파일) / 처리한 역할
- 결정: 결정한 사람 / 내용 요약 / 기록 위치(문서와 ID)
-->

- 2026-12-16 [결정] 사용자 / 기능 범위를 프로젝트 스펙의 CB-US-7(게시글 수정), CB-US-8(게시글 삭제)로 정함(comments 기능에서 묶기로 한 것) / 이 파일, `../comments/progress.md`
- 2026-12-16 [상태 변경] 통합 방식은 PR 방식(AGENTS.md 선언), 기준 브랜치 `main`, 기능 브랜치 `feature/post-manage` / PM
- 2026-12-16 [상태 변경] `../follow-ups.md`의 `열림` 항목 1건(백엔드 연결 실패 시 `getMe` 오류)은 게시글 수정, 삭제와 관련이 없어 넣지 않음 / PM
- 2026-12-16 [상태 변경] 기능 명세 작성 시작 / PM
- 2026-12-16 [결정] 사용자 / 게시글 삭제 팝업의 제안 문구(제목 "게시글을 삭제할까요?", 설명 "이 글에 달린 댓글 N개도 함께 삭제돼요. 삭제한 뒤에는 되돌릴 수 없어요.") 채택, 댓글 0개면 앞 문장을 뺌(PM 제안 채택) / plan.md 3절 "시안의 제안 문구"
- 2026-12-16 [결정] 사용자 / 수정 화면에도 작성 화면에서 채택한 제안 문구(빈 항목, 최대치 안내, 제목 글자 수)를 그대로 씀(PM 제안 채택) / plan.md 3절 "시안의 제안 문구"
- 2026-12-16 [결정] 사용자 / 저장 뒤 상세 이동은 상세 진입으로 보아 조회수를 1 올림(글 작성과 같음, PM 제안 채택) / plan.md 3절 "저장 성공"
- 2026-12-16 [결정] 사용자 / 제목과 내용을 바꾸지 않고 저장해도 수정 시각을 기록해 "수정됨"을 남김(PM 제안 채택) / data-model.md Post.updatedAt
- 2026-12-16 [결정] PM / 스펙이 정하지 않은 동작: 수정 화면 값은 조회수를 올리지 않는 작성자 전용 읽기(`GET /posts/{postId}/edit`)로 가져옴, 수정, 삭제 가능은 서버가 `canEdit`, `canDelete`로 줌, `PUT` 검사 순서는 로그인, 게시글, 권한, 입력값, 남의 글이나 없는 글의 수정 화면 주소는 찾을 수 없는 게시글 화면, 수정 화면의 취소는 상세 링크(시안), 저장 중 401은 수정 화면으로 돌아오는 로그인(글 작성 결정과 같음), 삭제 뒤 목록 첫 페이지로 replace, 삭제 404는 성공과 같이, 게시글 삭제 때 게시됨 댓글에 `deleted_at` 기록하고 운영 로그는 게시글 한 행, 경로 매개변수 `PostId`를 `common.yaml`로 옮김(같은 Go 패키지에서 이름 겹침) / plan.md 3절, data-model.md
- 2026-12-16 [상태 변경] 기능 명세 초안 작성(plan.md, data-model.md, quickstart.md, tasks.md, posts.yaml에 `PUT`, `DELETE /posts/{postId}`, `GET /posts/{postId}/edit`, `PostDetail.canEdit`, `canDelete`, openapi.yaml 경로 등록, common.yaml `PostId`와 설명, comments.yaml 참조). scratchpad에서 oapi-codegen으로 생성해 `go vet ./internal/api/` 통과, openapi-typescript 생성 확인 / PM
- 2026-12-16 [리뷰 처리] 명세 리뷰 1회차 / CRITICAL 0, HIGH 0, MEDIUM 5, LOW 1, Q 0. 종료 조건 충족 / 모두 수용. A1(작성자 읽기와 수정용 읽기 표현이 다름) plan.md 5절을 "작성자 읽기(수정용 읽기 겸)"로 맞춤. C1(`ViewPost`가 `author_id`를 돌려주지 않아 `canEdit` 판정 불가) T006에 RETURNING 추가. C2(T014, T001이 고칠 파일이 소스 구조에 없음) plan.md 5절에 `comments.tsx`, `comment-counts.ts`, `comments.go` 추가. C3(댓글 `deleted_at`이 게시글과 같은 시각인지 확인 없음) T013, T011에 명시. E1(처음 값이 최대 글자 수일 때의 안내 검증 없음) T005에 추가. E2(댓글을 지운 뒤 팝업의 댓글 수 검증 없음) T012에 추가. "구현 시 확인" 2건(정수가 아닌 수정 주소의 방문자, 쿠키를 실은 상세의 뒤로 가기 조회수)은 T009 메모로 옮김 / plan.md, tasks.md / PM
- 2026-12-16 [상태 변경] 명세 리뷰 종료, draft PR https://github.com/khghouse/loop-harness/pull/23 생성. 사용자 명세 검토 요청 / PM
- 2026-12-16 [결정] 사용자 / 명세 확정. 명세 확정 커밋 a55a7da33286c774ff7b679afc0abca03c2e3cad / plan.md / PM
- 2026-12-16 [상태 변경] QA 세션 시작, `qa-cases.md` 작성(QC-001~QC-034: CB-US-7 20건, CB-US-8 13건, 시안 1건, 탐색 12항목). PM에게 스펙 밖 요구사항 확인 요청 / QA
- 2026-12-16 [리뷰 처리] QA 테스트 케이스 확인(qa-cases.md, 커밋 a4ef2c0) / 스펙에 없는 요구사항 없음. QC-001~QC-034 근거가 스펙 ID, plan.md 3절, data-model.md, 계약, 시안에 있음. QC-012, QC-034의 "버튼이 없을 때 빈 공간 없음"은 시안 DetailMember의 빈 버튼 자리 모양이라 수용. 정의가 없는 동작(포커스 가두기, 배경 누르기, 동시 수정)은 탐색에만 둠 / 탐색 "삭제한 글이 2페이지에 있을 때(글 11개 이상)"는 한 페이지 20개(CB-D-002)라 21개 이상으로 고치도록 QA에 요청 / PM
- 2026-12-16 [리뷰 처리] PM의 QA 테스트 케이스 확인 / 탐색 "삭제한 글이 2페이지에 있을 때"의 글 수가 한 페이지 20개(CB-D-002)와 맞지 않음 / 수용, "21개 이상"으로 고침 / qa-cases.md / QA
- 2026-12-16 [상태 변경] 구현 시작. 브랜치 `feature/post-manage`, PR과 명세 확정 커밋 확인. 출발 `scripts/check.sh`는 PM이 고친 계약과 생성 코드가 달라 "생성 코드" 단계에서 exit 1(T001 범위라 T001에서 고침) / 구현
- 2026-12-16 [상태 변경] 기반 체크포인트(T001~T003). `scripts/check.sh` exit 0(백엔드 테스트, 프론트엔드 검사, E2E 46건 통과). 마이그레이션 00004는 테스트 DB에서 goose `up`, `down`, `up` 통과, `delete_post`에 `post_id`가 없는 행과 `delete_comment`에 `comment_id`가 없는 행을 DB가 거절(`admin_logs_target_check`) / 구현
- 2026-12-16 [상태 변경] CB-US-7 체크포인트(T004~T010). `scripts/check.sh` exit 0(Vitest 60건, E2E 55건, 기존 `post-write.spec.ts`, `post-detail.spec.ts`, `comments.spec.ts` 포함). 수용 시나리오 1~3의 테스트(`TestGetPost_Permissions`, `TestGetPostForEdit_*`, `TestUpdatePost_*`, `post-manage.spec.ts`의 세 테스트) 통과. quickstart 실행은 T018에서 두 시나리오를 함께 함 / 구현
- 2026-12-16 [상태 변경] T009 구현 시 확인. (1) 저장 뒤 뒤로 가기: 작성과 같이 `router.refresh()` 뒤 `router.replace(상세)`로 상세 API는 저장 뒤 한 번만 불리고(조회수 +1), 뒤로 가기로 돌아간 기록(이전 상세 주소)에도 바뀐 내용과 같은 조회수가 보이며 조회수가 오르지 않음(E2E "수정해 저장하면 상세에 바뀐 내용과 수정됨이 보인다"). PM에게 올릴 것 없음. (2) 방문자가 정수가 아닌 수정 주소(`/posts/abc/edit`)를 열면 proxy가 ID를 보지 않으므로 로그인 화면(`/login?next=%2Fposts%2Fabc%2Fedit`)으로 감. 로그인한 회원은 찾을 수 없는 게시글 화면. (3) 상세 API에 쿠키를 실은 뒤에도 `post-detail.spec.ts`와 `comments.spec.ts`의 뒤로 가기 조회수 테스트 통과. (4) matcher `/posts/:postId/edit`는 `/posts/new`, 상세와 겹치지 않음 / 구현
- 2026-12-16 [상태 변경] CB-US-8 백엔드(T011, T013, T015)를 CB-US-7 체크포인트 커밋에 함께 넣음(같은 파일에 이어 썼기 때문). T011은 자리 코드(`not implemented`)에서 5개 테스트 모두 실패를 확인한 뒤 구현해 통과. 백엔드 `golangci-lint` 0건, `go test -count=1 ./...` 통과 / 구현
- 2026-12-16 [상태 변경] CB-US-8 체크포인트(T012, T014, T016, T017). T012 E2E 5개는 구현 전 모두 실패(팝업 없음)를 확인한 뒤 구현해 통과. `scripts/check.sh` exit 0(E2E 60건, 기존 `comments.spec.ts` 포함). 댓글 팝업과 게시글 팝업은 공용 `app/_components/confirm-dialog.tsx`로 함께 씀(한 화면에 둘이라 `dlg-title`, `dlg-desc`에 `useId`를 붙임). 팝업의 댓글 수는 댓글 영역이 layout effect로 알린 값(`lib/comment-counts.ts`)을 읽음 / 구현
- 2026-12-16 [상태 변경] T016 구현 시 확인. 삭제 204, 404 뒤 `router.refresh()`와 `router.replace("/")`로, 뒤로 가기로 돌아간 이전 목록에도 지운 글이 없고 앞서 연 다른 글의 조회수가 오르지 않음(E2E "삭제를 확정하면 글과 댓글이 목록과 상세에서 바로 보이지 않는다"에서 확인). PM에게 올릴 것 없음 / 구현
- 2026-12-16 [상태 변경] T018 quickstart 실행(DB `community_board_quickstart`, 백엔드 8080, 프론트엔드 3000). 회원 셋은 화면 대신 `POST /members`로 가입(201, `Set-Cookie`에 `HttpOnly; Secure; SameSite=Lax`). 화면 단계는 Playwright 스크립트로 창 넷(방문자, 1번, 2번, 관리자)을 열어 확인: CB-US-7 1~5, CB-US-8 1~5의 기대 결과 모두 일치(팝업 가운데, `::backdrop` 전체 덮음, 설명 "댓글 3개"와 0개 문구, 포커스, 뒤로 가기 화면에 지운 글 없음, 수정 화면 조회수 그대로, 저장 뒤 +1). "찾을 수 없는 게시글" 3건은 처음 스크립트가 화면을 기다리지 않아 NG로 나와, 기다리게 고쳐 다시 확인해 통과. API: `GET /posts/1/edit` 200/403/401/404, `PUT` 204(제목 앞뒤 공백 지움, 같은 값 다시 보내도 `updated_at` 바뀜), 빈 입력 400(`fields` title, body `invalid`), 남의 글 403(입력이 틀려도), `Origin` 없음 403, 쿠키 없음 401. `DELETE` 다시 404, 쿠키 없음 401, `Origin` 없음 403, 2번 회원이 1번 글 403. DB: 2번 글 `deleted` t, 댓글 3/3, 1번 회원 삭제 뒤 운영 로그 0, 관리자 삭제 뒤 `3|delete_post|3|` 한 행, 관리자 자기 글 삭제 뒤에도 한 행 그대로 / 구현
- 2026-12-16 [상태 변경] T019 `grep -rln "oapi-codegen/runtime" backend --include='*.go'` → `backend/internal/api/server.gen.go`뿐. T020 `internal/db/`, `internal/testdb/`, 테스트 밖에서 `Exec`, `Query`, `QueryRow` 호출과 SQL 문자열 검색 → 없음(`server.gen.go`의 `BindQueryParameterWithOptions`는 URL 쿼리). T021 `frontend/app`, `frontend/lib`, `frontend/proxy.ts`에서 `localStorage`, `sessionStorage`, `document.cookie` 검색 → 없음. 완료 정의의 시나리오, 기능 항목(코드 리뷰, QA, 사용자 확인 제외) 체크 / 구현
- 2026-12-16 [리뷰 처리] 코드 리뷰 1회차(범위 a55a7da..78115f2) / CRITICAL 0, HIGH 0, MEDIUM 1, LOW 1, Q 0. 종료 조건 충족 / 모두 수용. B1(`post-form.tsx`의 숨김 정리 effect가 처음 값이 바뀔 때도 돌아, 저장 뒤 다시 수정을 누르면 저장 전 값이 채워짐): E2E "저장한 뒤 상세에서 다시 수정을 누르면 저장한 값이 채워진다"를 먼저 써서 실패(저장 전 제목이 채워짐)를 확인함. 새 처음 값은 렌더 중에 상태로 옮기고(`comments.tsx`의 `shownInitial`과 같은 방식), 정리 effect는 의존성을 비운 채 ref의 최신 처음 값으로 되돌리게 고쳐 통과. L1(공용 폴더로 옮긴 `post-form.tsx` 주석의 `plan.md`가 어느 기능 문서인지 모호): `post-writing plan.md`, `post-manage plan.md`로 기능 이름을 붙임. MEDIUM, LOW 반영이라 다시 리뷰받지 않음(ADR-0021). `scripts/check.sh` exit 0(E2E 61건) / `frontend/app/_components/post-form.tsx`, `frontend/e2e/post-manage.spec.ts` / 구현
- 2026-12-17 [상태 변경] QA 기능 검증 1회차 시작. 사용자 결정으로 구현 역할의 완료 보고 메시지 대신 저장소의 증거로 시작: 검증 대상 `a1c8422`(기능 브랜치에 push됨, PR #23 CI `check` pass), 이 커밋의 `scripts/check.sh` exit 0(E2E 61건)은 위 구현 로그 "[리뷰 처리] 코드 리뷰 1회차". worktree `.claude/worktrees/qa-post-manage`, 백엔드 8180, 프론트엔드 3100, DB `community_board_qa`, 회원 셋은 `POST /members`로 가입. 이 환경에서는 Turbopack이 Google 폰트를 받지 못해(`Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'`) 프론트엔드에 `NEXT_TURBOPACK_EXPERIMENTAL_USE_SYSTEM_TLS_CERTS=1`을 붙여 띄움 / QA
- 2026-12-17 [이슈] QA-D1 게시글 삭제 중 세션 만료 뒤 로그인 화면이 입력을 받지 않음 / 관련: plan.md 3절 "삭제 결과"(401이면 `/login?next=%2Fposts%2F<id>`), CB-FR-037, ADR-0009, qa-cases.md QC-031 / 재현(a1c8422): 1번 회원으로 `/posts/2` 상세를 엶 → DB에서 `DELETE FROM sessions WHERE member_id=1`(또는 브라우저 쿠키 삭제) → "삭제" → 팝업 "삭제" → `/login?next=%2Fposts%2F2`로 감 → 이메일 칸을 눌러 입력 / 기대: 로그인 화면에서 로그인하면 `/posts/2`로 돌아옴 / 실제: 이메일, 비밀번호 칸에 입력되지 않음(값 빈 채, 포커스 BODY), "로그인" 클릭과 Tab도 반응 없음. 숨은 이전 상세 화면의 게시글 삭제 `<dialog>`가 `open`이고 `:modal`(버튼 두 개 비활성)로 남아 문서 나머지가 비활성(inert)이 된 것으로 보임. 새로고침하면 풀림. 댓글 삭제 팝업의 401(3번 글, 2번 회원)은 같은 조작에서 정상 / 차단 여부: 판정 기준(수용 시나리오, 계약, 권한)에는 들지 않아 그 밖의 결함. 다만 새로고침 전까지 로그인할 수 없으므로 이 기능에서 고치기를 권함. 고칠 방법 제안: 401로 이동하기 전에 팝업을 닫음(`dialog.close()`) / QA
- 2026-12-17 [이슈] QA-D2 수정 화면을 주소로 연 적이 있으면, 저장 뒤 다시 연 수정 화면이 잠깐 저장 전 값을 보이고 그사이 입력이 사라짐 / 관련: CB-US-7 수용 시나리오 1, CB-FR-017, plan.md 3절 "수정 화면", 코드 리뷰 B1(같은 증상의 다른 흐름), qa-cases.md QC-005 / 재현(a1c8422): 1번 회원으로 `/posts/1/edit`을 주소창에 직접 엶 → 제목을 `저장값1`로 바꿔 "저장" → 상세에서 "수정" / 기대: 수정 화면이 열릴 때 제목 칸이 `저장값1` / 실제: 열린 직후 0~250ms 동안 제목 칸이 저장 전 값(앞서 주소로 열었을 때의 값)이고 500ms쯤 `저장값1`로 바뀜. 그 사이 제목 끝에 `추가`를 입력하면 `추가`가 사라지고 `저장값1`만 남음(3회 중 2회 재현). 목록 → 상세 → 수정 → 저장 → 수정 흐름은 3회 모두 처음부터 저장한 값(코드 리뷰 B1 수정 확인) / 차단 여부: 그 밖의 결함(값은 결국 맞게 채워짐). 고칠 방법 제안: 수정 화면 경로가 클라이언트 캐시의 이전 렌더를 먼저 보이지 않게 하거나, 처음 값이 바뀌면 폼을 다시 만듦(`key`에 저장 시각 등) / QA
- 2026-12-17 [상태 변경] QA 기능 검증 1회차 결과(a1c8422) / QC-001~QC-034 중 통과 32, 실패 2(QC-005 QA-D2, QC-031 QA-D1), 미확인 0. 탐색 12항목 중 이상 없음 10, 미확인 1(한글 조합 입력), 갈음 1. 차단 결함 0, 그 밖의 결함 2. 결과 표와 탐색 결과는 qa-cases.md. 수용 시나리오 CB-US-7 1~3, CB-US-8 1~5의 케이스는 모두 통과 / QA
- 2026-12-17 [결정] QA-D1, QA-D2를 이 기능에서 고침 / 근거: 두 건 모두 이미 확정한 명세를 지키지 못한 결함이고, 고쳐도 명세와 해석은 바뀌지 않음. QA-D1은 plan.md 3절 "삭제 결과"(401이면 로그인 화면으로 감)의 목적인 로그인을 막음. QA-D2는 CB-FR-017과 plan.md 3절 "수정 화면"(저장된 값을 처음 값으로 채움)을 잠깐 어기고 입력을 잃게 함 / 처리: 구현이 고치고 회귀 E2E를 더함(QA-D1: 삭제 401 뒤 로그인 칸에 입력되는지, QA-D2: 수정 화면을 주소로 연 뒤 저장하고 다시 연 수정 화면의 처음 값). 고칠 방법은 구현이 정함. 고친 뒤 QA가 QC-005, QC-031과 영향받는 케이스를 다시 검증 / PM
