# 진행 기록: 게시글 열람

<!-- 역할 표는 바뀌면 고친다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않는다. 규칙은 harness/roles/README.md. -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| PM | Community board post reading | local_c214da6e-ac92-4a42-9344-abf55e878ef0 | 2026-11-30 | 진행 중 |
| QA | Role QA post-reading | local_f54b3a7a-5f53-4a50-9e11-5a8c463fe0bf | 2026-12-04 | 진행 중 |
| 구현 | Role-dev post-reading | local_7a40d6a3-ea87-4494-8635-0183b6eff647 | 2026-12-06 | 진행 중 |

## 로그

<!--
형식: - <YYYY-MM-DD> [종류] 내용
종류: 리뷰 처리, 이슈, 에스컬레이션, 결정, 상태 변경
- 리뷰 처리: 출처 / 지적 / 판단(수용, 반려, 에스컬레이션)과 근거 / 반영(커밋 또는 파일) / 처리한 역할
- 결정: 결정한 사람 / 내용 요약 / 기록 위치(문서와 ID)
-->

- 2026-11-30 [결정] 사용자 / 기능 범위를 프로젝트 스펙의 CB-US-1(게시글 목록 열람), CB-US-2(게시글 상세 열람)로 정함 / 이 파일
- 2026-11-30 [상태 변경] 기능 명세 작성 시작 / PM
- 2026-11-30 [상태 변경] 기능 명세 초안 작성(plan.md, data-model.md, quickstart.md, tasks.md, contracts/posts.yaml, openapi.yaml 경로 등록). openapi-typescript 7.13.0으로 계약 생성을 scratchpad에서 확인(exit 0) / PM
- 2026-11-30 [리뷰 처리] 명세 리뷰 1회차 / HIGH 1, MEDIUM 3, LOW 5, Q 2 / E1(T010, T017 필드 인용 누락) 수용: 인용 추가. C1(정수 아닌 page) 수용: T004에 파라미터 오류 처리기, T007에 `page=abc`. C2(정수 아닌 postId) 수용: 계약에 400 추가, 화면은 API를 부르지 않고 notFound, T015, T016에 경우 추가. C3(마지막 페이지 초과) 수용: plan.md 3절에 동작, T008에 (10, 3). C4 수용: plan.md 소스 구조와 T002 경로 보완. A1 수용: T001의 제약 값 삭제. F1 수용: 머리말에 CB-FR-040. F2 수용: ADR-0006의 작업 참조를 T002, T022로 고침(결정 내용 변화 없는 참조 보완). F3 수용: 파생 값에 edited. "구현 시 확인" 7건은 tasks.md 해당 작업 메모로 옮김. Q 2건(번호=Post.id, Asia/Seoul)은 사용자 확인 대기 / docs/specs/community-board/post-reading/, contracts/posts.yaml, docs/decisions/0006 / PM
- 2026-11-30 [결정] 사용자 / 명세 리뷰 1회차 Q 2건 승인: 목록의 번호는 게시글 ID(Post.id), 화면의 시각은 한국 시간(Asia/Seoul) 고정 / plan.md 3절 "목록의 번호", "시각"
- 2026-11-30 [리뷰 처리] 명세 리뷰 2회차 / CRITICAL 0, HIGH 0, MEDIUM 4, LOW 2. 종료 조건 충족으로 리뷰 종료 / C1(playwright.config.ts 작업 없음) 수용: T009 경로와 검증 추가. C2(메모 위치) 수용: T004 아래로 이동. F1(sqlc 생성 시점) 수용: T004는 pgx 풀만 받고 sqlc `Queries`는 T010에서 연결, 의존성 문장 정정. B1(동시성 기대값) 수용: 조회수 0인 새 게시글로 `TestGetPost_ConcurrentViews` 분리. C3(날짜 테스트 순서) 수용: 날짜 테스트를 T008로 옮김. C4(화면의 page 정규화와 초과 페이지 검증 없음) 수용: T009에 E2E 경우 추가. "구현 시 확인" 2건(servers /api 접두어, page 기본값 적용)을 T004, T011 메모로 옮김. Q 2건은 사용자 결정으로 해소됨 / tasks.md / PM
- 2026-11-30 [상태 변경] 기능 명세 초안 완료, 사용자 확정 대기 / PM
- 2026-12-03 [결정] 사용자 / 기능 명세 확정 / plan.md 머리말 상태
- 2026-12-03 [상태 변경] 기능 명세 확정, 구현 시작 가능 / PM
- 2026-12-04 [상태 변경] QA 테스트 케이스 작성 시작 / QA
- 2026-12-04 [상태 변경] QA 테스트 케이스 작성 완료(qa-cases.md, QC-001~QC-020), PM 확인 요청. 앱 검증은 구현 완료 보고 뒤 / QA
- 2026-12-04 [리뷰 처리] QA 테스트 케이스 PM 확인(qa-cases.md QC-001~QC-020, 탐색) / 스펙에 없는 요구사항 여부 / QC-017 일부만 근거 없음. 목록의 제목을 "잘림 없이" 보이는 것과 "긴 문자열이 화면 밖으로 넘치지 않는다"는 프로젝트 스펙, plan.md, 시안 어디에도 없어 기대 결과에서 빼고 탐색의 질문 항목으로 옮기도록 요청. 상세의 제목과 본문 전체 표시, 줄바꿈 유지(tasks.md T019), HTML 문자를 글자 그대로 보이는 것(CB-FR-009 본문 표시)은 근거가 있어 유지. 나머지 케이스와 탐색은 프로젝트 스펙, plan.md 3절, 계약, 시안에 근거가 있어 수용 / qa-cases.md는 QA가 고침 / PM
- 2026-12-04 [리뷰 처리] PM 확인 / QC-017의 근거 없는 기대 결과 2건 / 수용: 기대 결과에서 빼고 탐색의 질문 항목으로 옮김, 제목과 본문 전체 표시와 줄바꿈은 상세로 한정 / qa-cases.md / QA
- 2026-12-05 [결정] 사용자 / 하네스 설계 세션(local_c09f9a8b-e809-47ef-a70a-13ffa9a2a454)이 전한 디자인 시안 결정을 이 세션에서 다시 확인받음: 디자인 시안을 시각의 기준으로 둠(프로젝트 스펙 CB-D-011), 상세의 "수정됨" 옆 수정 시각과 계약 `PostDetail.updatedAt`, 이전과 다음 5페이지 버튼은 숨기지 않고 비활성, 빈 화면 3개(게시글 없음, 마지막 페이지 초과, 찾을 수 없는 게시글)는 시안대로, 범위 밖 영역은 비워 두고 레이아웃은 시안 기준, 시안의 "제안" 문구 채택, "로그인하고 첫 글 쓰기" 버튼은 뺌 / spec.md CB-D-011, plan.md 1절, 2절, 3절
- 2026-12-05 [결정] PM / 계약 `PostDetail.edited`를 없애고 `updatedAt`(선택)의 유무로 수정 여부를 전한다. 같은 정보를 두 필드에 두지 않기 위해서다 / contracts/posts.yaml, data-model.md "파생 값"
- 2026-12-05 [상태 변경] 디자인 시안 반영: spec.md(디자인 시안 링크, CB-D-011, 변경 이력), plan.md(관련 화면 표, 3절 페이지 이동 영역, 수정됨, 빈 화면과 문구, 디자인 토큰, 규칙 점검에 ADR-0014, ADR-0015, CB-D-011), contracts/posts.yaml, data-model.md, quickstart.md, tasks.md(T006 토큰과 글꼴, T008, T009, T013, T015, T016, T018, T019) / PM
- 2026-12-05 [리뷰 처리] 명세 리뷰 3회차(디자인 시안 반영 뒤 새 리뷰어) / CRITICAL 0, HIGH 0, MEDIUM 2, LOW 3, Q 1. 종료 조건 충족으로 리뷰 종료 / B1(정수 아닌 숫자, 범위 초과 page와 postId) 수용: plan.md 3절에 "안전한 양의 정수" 규칙, T009, T013, T016, T019에 반영. F1(현재 페이지 aria-label) 수용: T009, T013에 "N페이지, 현재 페이지" 명시. F2 수용: 초과 페이지 안내 문구 전체 인용. C1 수용: T024에 /api 스모크 확인 추가. C2 수용: 문서 트리에 qa-cases.md. Q1(수정 시각 표시가 새 요구사항인가): 사용자가 2026-12-05에 직접 결정한 항목이라 프로젝트 스펙 CB-D-012로 기록해 해소. "구현 시 확인" 3건은 T001, T009, T011 메모로 옮김 / spec.md, plan.md, tasks.md / PM
- 2026-12-05 [리뷰 처리] PM 요청(디자인 시안 반영) / QC-003, 004, 006, 007, 014, 015, 016, 019, 020 갱신 / 수용: spec.md CB-D-011, CB-D-012, plan.md 1~3절, 시안과 대조해 반영. QC-013의 링크 이름도 "목록으로"로 맞춤. 질문 2건(댓글 0개 표시, 초과 페이지의 "이전 5페이지")은 PM 회신 대기 / qa-cases.md / QA
- 2026-12-05 [결정] PM / QA 질문 2건(디자인 시안 반영 뒤) / 1. 댓글 0개는 `[0]` 대신 표시하지 않는다. 근거: `Main.dc.html`의 댓글 없는 행(245번, 236번)에 `[n]`이 없고, CB-D-011이 시안을 시각의 기준으로 둔다. CB-FR-001은 댓글이 있을 때 수를 보이는 것으로 해석한다. 2. 마지막 페이지를 넘는 `page`는 묶음 수와 관계없이 이전과 다음 버튼이 모두 비활성이다. 근거: `canvas.json` 디자이너 메모 "없는 페이지에서는 이전과 다음 묶음 버튼을 모두 비활성" / plan.md 3절 "댓글 수", "페이지 이동 영역", tasks.md T008, T009, T013 / PM
- 2026-12-05 [리뷰 처리] PM 결정(QA 질문 2건) / 댓글 0개 표시, 초과 페이지의 버튼 / 수용: QC-001은 댓글 없는 행에 [n] 없음, QC-007에 120개 ?page=100 경우 추가 / qa-cases.md / QA
- 2026-12-05 [결정] 사용자 / 댓글 0개는 시안대로 `[n]`을 숨긴다(CB-FR-001 보완). 하네스 설계 세션(local_c09f9a8b-e809-47ef-a70a-13ffa9a2a454)이 전한 결정을 이 세션에서 사용자에게 다시 확인받음. PM 해석으로 둔 앞선 결정을 프로젝트 스펙 결정으로 올림 / spec.md CB-D-013, plan.md 3절 "댓글 수"
- 2026-12-06 [상태 변경] 구현 시작. 출발 상태 `scripts/check.sh`가 "생성 코드가 원본과 맞는지 확인" 단계에서 실패(exit 1). 원인은 계약에 더한 경로를 아직 생성하지 않은 것으로, T002의 범위라 T001부터 진행 / 구현
- 2026-12-06 [상태 변경] 준비, 기반 단계(T001~T006) 완료, `scripts/check.sh` exit 0. 확인한 것: 생성 코드는 `page` 기본값을 적용하지 않는다(`*int`), 파라미터 바인딩 오류는 strict 옵션이 아니라 `StdHTTPServerOptions.ErrorHandlerFunc`로 간다, 생성된 라우트는 `/api` 접두어 없이 `/posts`다, 라우트 등록 뒤에도 없는 경로는 기본 404 본문이다. T004의 미구현 핸들러는 501 대신 500 `Error`를 줬다(T011, T018에서 대체). `next/font`의 CSS가 `turbopack.rules`의 Tailwind 로더를 거쳐 개발 서버에서 깨져 `next.config.ts`의 규칙에 `condition: { not: "foreign" }`를 더함 / 구현
- 2026-12-06 [상태 변경] CB-US-1 단계(T007~T014) 완료. 증거: `go test ./internal/server/` ok(TestListPosts 7개), `npm test` 29 passed, `npx playwright test` 8 passed, `scripts/check.sh` exit 0. quickstart CB-US-1: 1단계 `curl /posts` 20개, 첫 항목 45 "게시글 45" 댓글 2 "작성자1", totalPages 3. 2단계 `?page=3` ID [5,4,3,2,1]. 3단계 120개에서 브라우저로 "다음 5페이지" → `/?page=6`, 다음 비활성, "이전 5페이지" → `/?page=1` 현재 페이지 1. 4단계 `?page=0` 400. 구현 중 발견: pgx가 시각을 프로세스 시간대(+09:00)로 읽어 API가 UTC가 아닌 시각을 줬다. 테스트에 UTC 검사를 더한 뒤 `.UTC()`로 고침. 화면의 page 검사는 `lib/params.ts`로 두고 단위 테스트를 더함 / 구현
- 2026-12-06 [리뷰 처리] 코드 리뷰 CB-US-1(ef6099b..523f870) / CRITICAL 0, HIGH 0, LOW 2 / C1(CB-US-2에서 쓸 `testdb.ViewCount`, e2e `viewCount`, `maxPostId`, `EmptyState`의 `titleAs`, `titleId`가 먼저 들어옴) 반려: 리뷰 권고대로 CB-US-2를 바로 이어 구현해 모두 쓰인다(T015, T016, T019). D1(E2E의 CSS 로케이터) 수용: 행과 칸은 `getByRole("row")`, `getByRole("cell")`, 현재 페이지는 이름 `/현재 페이지/`로 찾음. Playwright `getByRole`에는 `current` 옵션이 없다. 상세 E2E의 `time` 로케이터도 `getByText`로 맞춤 / 수정 커밋 "fix: 목록 E2E의 요소를 역할로 찾도록 변경" / 구현
- 2026-12-06 [상태 변경] CB-US-2 단계(T015~T020) 완료. 증거: `go test ./internal/server/` ok(TestGetPost 6개 포함 13개), `npx playwright test` 11 passed, `scripts/check.sh` exit 0. quickstart CB-US-2: 목록만 연 뒤 DB 조회수 10 그대로, 목록에서 45번 클릭 → `/posts/45` "게시글 45", "작성자1", 작성일시, "본문 45", "조회 11". 다시 열면 "조회 12". 45번은 "수정됨"과 수정 시각이 보이고 44번은 없음. 44번 삭제 뒤 API `/posts/44` 404, 화면 "게시글을 찾을 수 없어요", 목록에 44 없음 / 구현
- 2026-12-06 [이슈] 화면의 찾을 수 없는 게시글은 HTTP 200으로 응답한다. `cacheComponents`에서 `<Suspense>` 안의 `notFound()`는 스트리밍이 시작된 뒤라 상태 코드가 바뀌지 않는다. API는 404다. 명세(plan.md 3절, qa-cases.md)는 화면의 상태 코드를 요구하지 않아 그대로 둔다. `canvas.json` 디자이너 메모는 "응답은 모두 404로 맞추기를 권합니다" / PM 확인 요청 / 구현
- 2026-12-06 [상태 변경] 마무리(T021~T024) 완료. T022: `oapi-codegen/runtime`을 import하는 파일은 `backend/internal/api/server.gen.go`뿐, `docs/tech-stack.md` 버전 칸을 1.10으로 확정. `go.mod` 직접 의존성은 pgx, runtime으로 모두 tech-stack에 있다. T023: 테스트와 `internal/testdb/`, sqlc 생성 코드 밖에서 SQL을 직접 실행하는 곳 없음. T024: 스모크 "빈 화면이 뜬다"는 첫 화면이 목록이라 이름을 "첫 화면이 뜬다"로 바꾸고 내용 검증은 post-list.spec.ts가 맡는다고 적음. "/api 요청이 Go 서버로 넘어간다"는 라우트 등록 뒤에도 기본 404 본문을 받아 통과. 그 밖에: 깨끗한 체크아웃에서는 `.next/`의 라우트 타입(`PageProps`)이 없어 `tsc`가 실패하므로 `scripts/check.sh`의 타입 검사 앞에 `npx next typegen`을 더함. `scripts/check.sh` exit 0 / 구현
- 2026-12-06 [리뷰 처리] 코드 리뷰 CB-US-2(523f870..f22aabf, 1f9884f 포함) / 발견 사항 없음, Q 1건(찾을 수 없는 게시글 화면의 HTTP 200)은 앞의 [이슈]로 PM 확인 요청 중 / 리뷰어가 확인하지 못했다고 적은 2^53 초과 ID를 직접 확인: `/posts/9007199254740993` 화면은 "게시글을 찾을 수 없어요", API는 같은 ID로 404, 서버 오류 없음 / 구현
- 2026-12-06 [상태 변경] 구현 완료, PM과 QA에게 완료 보고. 남은 완료 정의: QA 통과 보고, 사용자 완료 확인 / 구현
- 2026-12-06 [상태 변경] 하네스 설계 세션(local_c09f9a8b-e809-47ef-a70a-13ffa9a2a454) 요청으로 QA 전 정리. `scripts/check.sh`의 `go test`에 `-count=1`을 더해 테스트 캐시를 끔(DB 상태와 마이그레이션 변경을 캐시가 감지하지 못함). 다시 실행한 `scripts/check.sh` exit 0, 백엔드 테스트 `ok ... 0.570s`(cached 아님), 단위 29 passed, E2E 11 passed. 완료 정의 체크: 시나리오 3항목(테스트는 CB-US-1, CB-US-2 [상태 변경] 로그의 증거, 작업 T001~T024 모두 [X], quickstart는 같은 로그의 단계별 결과), 기능 7항목 중 QA 통과와 사용자 확인을 뺀 6항목(check.sh와 ADR-0004 생성 코드 확인 단계는 이번 실행, ADR-0006, ADR-0007은 마무리 [상태 변경] 로그의 T022, T023, 이후 관련 파일 변경 없음, 코드 리뷰는 [리뷰 처리] 로그 2건) / 구현
- 2026-12-06 [결정] 사용자 / 찾을 수 없는 게시글 화면의 HTTP 200을 받아들인다. 화면은 찾을 수 없음 화면과 noindex 태그를 보이고, API는 404다. Next.js 스트리밍과 Cache Components의 동작이다(not-found.md). 하네스 설계 세션(local_c09f9a8b-e809-47ef-a70a-13ffa9a2a454)이 전한 결정을 이 세션에서 사용자에게 다시 확인받음. 앞선 [이슈](화면 HTTP 200)는 해소됨. QA에 QC-015 기대 결과에 noindex를 더하도록 요청함(상태 코드는 기대 결과에 넣지 않음) / plan.md 3절 "삭제된 게시글" / PM
- 2026-12-06 [리뷰 처리] PM 요청(찾을 수 없는 게시글 화면의 HTTP 200 결정) / QC-015 / 수용: 기대 결과에 noindex 메타 태그를 더하고 상태 코드는 넣지 않음 / qa-cases.md / QA
