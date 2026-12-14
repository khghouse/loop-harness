# 진행 기록: 게시글 작성

<!-- 역할 표는 바뀌면 고칩니다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않습니다. 규칙은 harness/roles/README.md. -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| PM | PM post-writing | local_f169b573-d408-4875-b113-da050601588f | 2026-12-14 | 진행 중 |
| 구현 | 구현 post-writing | local_343ca290-a594-45f5-ad8c-d592f9d0bf1a | 2026-12-14 | 진행 중 |
| QA | QA post-writing | local_0089ae18-ae45-4d49-858e-4583a4e5cd0e | 2026-12-14 | 진행 중 |

## 로그

<!--
형식: - <YYYY-MM-DD> [종류] 내용
종류: 리뷰 처리, 이슈, 에스컬레이션, 결정, 상태 변경
- 리뷰 처리: 출처 / 지적 / 판단(수용, 반려, 에스컬레이션)과 근거 / 반영(커밋 또는 파일) / 처리한 역할
- 결정: 결정한 사람 / 내용 요약 / 기록 위치(문서와 ID)
-->

- 2026-12-14 [결정] 사용자 / 기능 범위를 프로젝트 스펙의 CB-US-5(게시글 작성)로 정함. CB-US-7(게시글 수정)은 이 기능에 넣지 않음 / 이 파일
- 2026-12-14 [상태 변경] 통합 방식은 PR 방식(AGENTS.md 선언), 기준 브랜치 `main`, 명세 브랜치 `spec/post-writing` / PM
- 2026-12-14 [상태 변경] 기능 명세 작성 시작 / PM
- 2026-12-14 [결정] 사용자 / 글 작성 시안(`WriteEmpty`, `WriteError`, `WriteMax`)의 제안 문구 5개와 제목 글자 수 표시를 모두 채택 / plan.md 3절 "시안의 제안 문구"
- 2026-12-14 [결정] 사용자 / 공백만 있는 제목과 내용은 비어 있는 것으로 봄. 제목은 앞뒤 공백을 지워 저장하고 내용은 그대로 저장(PM 제안 채택) / spec.md CB-D-022, data-model.md Post.title, Post.body
- 2026-12-14 [결정] PM / 스펙이 정하지 않은 동작: 글자 수는 코드 포인트, 방문자 차단은 proxy, 취소 확인 팝업 없음, 등록 성공은 replace 이동, 작성 중 세션 만료는 로그인 화면으로(내용 보존 안 함), 403과 5xx는 폼 유지 / plan.md 3절
- 2026-12-14 [상태 변경] 기능 명세 초안 작성(plan.md, data-model.md, quickstart.md, tasks.md, contracts/posts.yaml `POST /posts`, contracts/common.yaml `FieldError.field`). scratchpad에서 oapi-codegen으로 생성해 `go vet ./internal/api/` 통과, openapi-typescript 7.13.0 생성 확인 / PM
- 2026-12-14 [결정] 사용자 / 작성 중 세션이 만료되어 등록이 401이면 로그인 화면으로 보내고, 로그인 뒤 빈 작성 화면으로 돌아옴. "하던 작업"(CB-FR-037)을 작성 화면으로 봄(명세 리뷰 1회차 Q1) / plan.md 3절 "작성 중 세션 만료"
- 2026-12-14 [리뷰 처리] 명세 리뷰 1회차 / CRITICAL 0, HIGH 1, MEDIUM 4, LOW 0, Q 1 / E1(T008, T011이 data-model.md "화면의 입력값"을 인용하지 않음) 수용: 인용 추가. C1(e2e/db.ts, login.spec.ts가 소스 구조에 없음) 수용: plan.md 5절에 추가. F1(`aria-describedby`가 시안과 다르고 오류와 최대치가 겹칠 때 미정) 수용: 시안 id로 글자 수, 오류, 최대치 순서이고 보이는 문구만 넣도록 plan.md 3절 "글자 수 표시"에 정함. B1(quickstart 3의 기대 결과 없음) 수용: 상세 이동과 제목 50자. B2(이모지 1자 범위) 수용: 코드 포인트 하나인 이모지로 한정. T006에 Post.updatedAt, deletedAt 인용 추가. Q1은 사용자 결정으로 해소. "구현 시 확인" 5건 중 4건을 T005, T007 메모로 옮김(strict 핸들러 본문 디코드, replace 이동의 조회수, 시드 시각, Playwright 쿠키). proxy matcher는 T009 메모에 이미 있음. quickstart의 curl 쿠키 건은 회원 인증 quickstart에서 같은 방식으로 확인된 절차라 반려 / plan.md, quickstart.md, tasks.md / PM
- 2026-12-14 [리뷰 처리] 명세 리뷰 2회차 / CRITICAL 0, HIGH 0, MEDIUM 3, LOW 1, Q 1. 종료 조건 충족으로 리뷰 종료 / B1(`aria-describedby` 괄호 문장이 모호) 수용: 시안 값을 그대로 쓰도록 plan.md 3절 "글자 수 표시"를 고침(오류 없음 `t-count t-max`, 오류 `t-count t-err`, 보이지 않는 `t-max`도 둠). Q1(보이지 않는 id를 빼면 `frontend/AGENTS.md` "시안의 aria-* 속성을 빼지 않습니다" 위반인지)은 시안 값을 그대로 따르게 바꿔 질문 자체가 사라짐(PM 판단, 해석 변경 없음). C1(proxy의 401, 200 밖 응답 미정) 수용: 그 밖의 응답과 연결 실패는 화면을 그림(plan.md 3절 "방문자 차단", T009). F1(깨진 JSON 예외가 작업 메모에만 있음) 수용: 계약 `createPost` description과 plan.md 3절 "응답"에 "올바른 JSON이면 로그인 확인이 먼저, 읽을 수 없는 본문은 400"으로 적음. C2(실행 순서) 수용: T003, T006 → T007, T004 → T008, T008, T009, T010 → T011로 고침. "구현 시 확인" 3건은 T007, T009, T011 메모에 이미 있음 / plan.md, tasks.md, contracts/posts.yaml / PM
- 2026-12-14 [상태 변경] 명세 리뷰 종료, plan.md 상태를 확정으로 바꾸고 명세 PR을 엶(PR 방식, 사용자 머지가 확정) / PM
- 2026-12-14 [상태 변경] PR 방식 변경(harness ADR-0020, 사용자가 PR #5 머지)에 따라 `spec/post-writing`을 `feature/post-writing`으로 바꾸고 `origin/main`을 병합. 기능 브랜치 `feature/post-writing`, 기준 브랜치 `main`. draft PR https://github.com/khghouse/loop-harness/pull/6 을 엶(PR #4 대체, PR #4 닫기와 원격 `spec/post-writing` 삭제는 사용자). 사용자 확정 대기 / PM
- 2026-12-14 [결정] 사용자 / 기능 명세 확정(PR #6의 변경 내용으로 대화에서 확정). plan.md 상태는 이미 `확정` / plan.md 머리말 상태
- 2026-12-14 [상태 변경] 명세 확정 커밋: `a452e3b779e30b541c67fb009830f38a3e969300`. 코드 리뷰 범위의 base입니다. 구현 시작 가능 / PM
- 2026-12-14 [상태 변경] 사용자가 PR #4를 닫고 원격 `spec/post-writing`을 지움 / PM
- 2026-12-14 [상태 변경] 구현 시작. 브랜치 `feature/post-writing`, PR https://github.com/khghouse/loop-harness/pull/6, 명세 확정 커밋 `a452e3b` 확인. 출발 상태 `scripts/check.sh` exit 1: 생성 코드 확인 단계에서 PM이 고친 계약의 코드가 다시 생성되지 않은 상태라 실패(T001 범위) / 구현
- 2026-12-14 [상태 변경] 1, 2단계 완료(T001, T002). T001에서 `FieldError.field`에 `title`, `body`가 더해져 `frontend/app/signup/signup-form.tsx`의 `Record<FieldName, ...>`가 타입 오류가 되어, 회원가입 폼의 칸 이름을 `keyof SignUpRequest`로 좁힘. 체크포인트 `scripts/check.sh` exit 0(Vitest 49 통과, Playwright 24 통과) / 구현
- 2026-12-14 [상태 변경] QA 테스트 케이스 작성(`qa-cases.md`, QC-001~QC-021과 탐색 항목). CB-US-5 수용 시나리오 1~6, CB-US-4 수용 시나리오 4, CB-D-022, CB-D-004, plan.md 3절의 정한 동작(글자 수 코드 포인트, 방문자 차단, 등록 중, 작성 중 세션 만료, 예상하지 못한 응답), 계약 `POST /posts`, 시안 WriteEmpty, WriteError, WriteMax를 근거로 함. PM 확인 요청 / QA
- 2026-12-14 [상태 변경] QA 테스트 케이스(`qa-cases.md` QC-001~QC-021, 탐색, 커밋 `0233dbf`) 확인. 모든 케이스의 기대 결과가 CB-US-5, CB-US-4 수용 시나리오 4, CB-D-004, CB-D-022, plan.md 3절, data-model.md, 계약, 시안에 근거가 있고 스펙에 없는 요구사항은 없음. 수정 요청 없음 / PM
- 2026-12-14 [상태 변경] 3단계(CB-US-5) 체크포인트. T003, T004, T005 테스트를 먼저 써서 실패를 확인함(go test: `TestCreatePost_*` 3개 실패, Vitest: `./char-count` 없음, Playwright: post-write 9건 실패). 구현 뒤 `scripts/check.sh` exit 0(Vitest 58 통과, Playwright 33 통과). 수용 시나리오 표의 테스트: `TestCreatePost_Success`, `TestCreatePost_InvalidInput`, `TestCreatePost_Unauthenticated`, `char-count.test.ts`, `post-write.spec.ts` 7개 시나리오와 세션 만료, 등록 중 버튼 비활성 / 구현
- 2026-12-14 [상태 변경] 구현 중 판단. (1) `cacheComponents`가 떠난 화면을 Activity로 숨겨 입력이 남으므로, 폼이 숨겨질 때(`useLayoutEffect` 정리 함수) 상태를 비움. 취소 뒤 다시 "글쓰기"를 누르면 빈 폼이라는 T005 기대 결과와 plan.md 3절 "취소"를 따른 것(Next.js 문서 `preserving-ui-state.md`). (2) 작성 중 세션 만료(401)는 `router.push`와 `router.refresh`로 로그인 화면에 가 머리글도 다시 그림. (3) Playwright에서 http의 localhost에 `__Host-` Secure 쿠키를 넣으려면 `url`이 아니라 `domain: "localhost"`, `path: "/"`로 넣어야 함(T005 메모의 `url` 방식은 "Invalid cookie fields"). 쿠키가 실제로 실렸는지 요청 헤더로 확인함. (4) T011 IME 확인: CDP `Input.imeSetComposition`으로 48자 뒤 한글 조합 입력 → 49자, 50자까지 정상, 50자에서 더 조합하면 늘지 않음. 실제 OS 입력기 확인은 아님 / 구현
- 2026-12-14 [상태 변경] quickstart 실행(개발 서버 3000, 8080). 개발 DB 비우기(TRUNCATE)는 자동 권한 검사가 막아 하지 않고, 기존 데이터(게시글 1개, `minji@example.com` 있음) 위에 새 회원 `qs-writer@example.com`(확인고래)으로 진행해 게시글 ID가 문서와 다름. CB-US-5: 1 등록 → `/posts/4`, 제목 앞뒤 공백 제거, 본문 두 줄, 조회 1, 뒤로 가기는 목록, COMMUNITY로 연 목록 첫 행이 새 글. 2 빈 칸, 공백만, 줄바꿈만 → 폼 위 안내, 칸 아래 문구, `aria-invalid`, `aria-describedby` `t-count t-err`, 제목 칸 포커스, 주소 그대로. 3 이모지 포함 51자, 5,001자 → 50자, 5,000자, "50 / 50", "5,000 / 5,000" 주의 색, 두 최대치 안내, 등록 → `/posts/3` 제목 50자. 4 입력하면 "14 / 50", "8 / 5,000"처럼 바로 바뀜. 5 취소 → `/`, 글 수 그대로, `localStorage`, `sessionStorage` 비어 있음, 다시 글쓰기 → 빈 폼. 6 방문자의 글쓰기와 `/posts/new` 직접 열기 → `/login?next=%2Fposts%2Fnew`. CB-US-4 시나리오 4: 그 로그인 화면에서 로그인 → `/posts/new` 빈 폼, 머리글 "확인고래 님". API: 쿠키 없음 401, Origin 없음 403, 생성 201 `{"id":2}`, 공백 제목과 빈 내용 400 `title`, `body` `invalid`, 51자 제목 400 `title`, 깨진 JSON 400(`fields` 없음) / 구현
- 2026-12-14 [상태 변경] 4단계 마무리. T013 quickstart는 위 기록, 자동 검증 `scripts/check.sh` exit 0(커밋 `c6b963c`, "생성 코드가 원본과 맞는지 확인" 단계 통과로 docs ADR-0004 충족). T014 `grep -rln "oapi-codegen/runtime" backend --include=*.go` → `backend/internal/api/server.gen.go`뿐. T015 `grep -rnE "\.(Exec|Query|QueryRow)\(" backend --include=*.go`에서 테스트, `internal/testdb/`, `internal/db/`를 빼면 `server.gen.go`의 `r.URL.Query()` 한 줄뿐(SQL 아님). T016 `grep -rnE "localStorage|sessionStorage|document\.cookie" frontend/app frontend/lib frontend/proxy.ts` → 없음. 세션 쿠키 처리는 회원 인증 그대로(`HttpOnly`) / 구현
- 2026-12-14 [리뷰 처리] 코드 리뷰 1회차, 범위 `a452e3b779e30b541c67fb009830f38a3e969300..81ded93` / CRITICAL 0, HIGH 0, MEDIUM 0, LOW 1, Q 0. 종료 조건 충족으로 리뷰 종료 / D1(`post-form.tsx`의 `leading-[1.7]` 임의값이 `frontend/AGENTS.md` 스타일 규칙 위반) 반려: 규칙이 금지하는 것은 색, 글꼴, 간격 값이고 줄 높이는 들지 않습니다. 시안(`WriteEmpty.dc.html`, CB-D-011 시각의 기준)이 내용 입력창에 `line-height:1.7`을 정하고, 토큰 시안(`Tokens.dc.html`)과 `@theme`에 1.7 토큰이 없어 시안 값을 그대로 씀. 줄 높이도 토큰으로만 쓰도록 규칙을 넓힐지는 PM에게 알림(완료 보고) / 반영 없음 / 구현
- 2026-12-14 [이슈] PR CI(run 49278156001) 실패: E2E "제목은 50자, 내용은 5,000자를 넘겨 입력할 수 없다"에서 `page.goto("/posts/new")` 직후 하이드레이션 전에 `fill`한 값이 지워짐(`toHaveValue` 기대 이모지 50개, 실제 ""). 원인은 테스트의 대기 부족이라, 주소로 작성 화면을 열 때 `waitForLoadState("networkidle")`을 기다리는 `gotoForm`을 두어 고침(단언은 그대로). 로컬 `--repeat-each 3` 27건 통과, `scripts/check.sh` exit 0. 테스트 대기만 바꿔 코드 리뷰는 다시 받지 않음 / 구현
- 2026-12-14 [상태 변경] 구현 완료 보고. 코드 커밋 `5d8a460`에서 `scripts/check.sh` exit 0(Vitest 58, Playwright 33 통과), PR CI(run 49279169765) 통과. 이 기록 커밋은 문서만 바꾸며, push 뒤 CI 통과를 확인하고 draft를 풂. 완료 정의에서 남은 것은 QA 통과 보고와 사용자 확인 / 구현
- 2026-12-14 [결정] PM / 코드 리뷰 D1(내용 입력창 `leading-[1.7]`): 반려를 유지합니다. `frontend/AGENTS.md`는 색, 글꼴, 간격 값만 토큰으로 제한하고 이 기능은 그 규칙을 지킵니다. 줄 높이까지 규칙을 넓히는 것은 기능 범위 밖의 컨벤션 변경이라 이 기능에서 다루지 않습니다(필요하면 `harness/conventions/README.md`로 따로) / progress.md 로그
