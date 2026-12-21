# 진행 기록: 게시글 정렬

<!-- 역할 표는 바뀌면 고칩니다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않습니다. 규칙은 harness/roles/README.md. -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| PM | PM post-sort | local_d659fb85-a004-4c44-8fe1-cf950fb09369 | 2026-12-21 | 종료 |
| QA | QA post-sort | local_3c1a0404-8dcf-4cf4-ad3b-9211a0754303 | 2026-12-21 | 종료 |
| 구현 | 구현 post-sort | local_c7bfef54-d858-4c0c-93cf-f70ffce599e9 | 2026-12-21 | 종료 |

## 로그

<!--
형식: - <YYYY-MM-DD> [종류] 내용
종류: 리뷰 처리, 이슈, 에스컬레이션, 결정, 상태 변경
- 리뷰 처리: 출처 / 지적 / 판단(수용, 반려, 에스컬레이션)과 근거 / 반영(커밋 또는 파일) / 처리한 역할
- 결정: 결정한 사람 / 내용 요약 / 기록 위치(문서와 ID)
-->

- 2026-12-21 [상태 변경] 기능 명세 작성 시작. 다룰 시나리오는 CB-US-11(게시글 정렬) 하나입니다(사용자 확인) / PM
- 2026-12-21 [상태 변경] 통합 방식: PR 방식(AGENTS.md 선언). 기준 브랜치 `main`, 기능 브랜치 `feature/post-sort` / PM
- 2026-12-21 [결정] 사용자 / 고른 정렬은 목록 안에서 이동할 때 유지하고, 상세의 "목록으로"와 머리글로 돌아오면 최신순 / 프로젝트 스펙 CB-D-029
- 2026-12-21 [결정] PM / 스펙이 정하지 않은 동작: 조회수나 댓글 수가 같으면 최신순, 정렬을 바꾸면 같은 검색의 1페이지, 잘못된 `sort`는 API 400이고 화면은 최신순 / plan.md 3절, data-model.md 정렬 조건
- 2026-12-21 [리뷰 처리] 명세 리뷰 1회차 / F1(HIGH) 글 등록 뒤 상세에서 뒤로 가기의 정렬이 CB-D-029와 CB-US-5 시나리오 1 사이에서 정해지지 않음 / 에스컬레이션. 사용자가 "주소의 정렬 그대로"로 결정. CB-US-5 시나리오 1의 "목록 맨 위"는 최신순 목록을 뜻함 / spec.md CB-D-029 문구 보완, plan.md 3절 "정렬 유지", tasks.md T004, quickstart.md 시나리오 8 / PM
- 2026-12-21 [리뷰 처리] 명세 리뷰 1회차 / C1(LOW) plan 소스 코드 트리에 `frontend/e2e/db.ts` 없음 / 수용 / plan.md 5절 / PM
- 2026-12-21 [리뷰 처리] 명세 리뷰 1회차 / F2(LOW) 계약 파일 머리 주석의 data-model 목록에 post-sort 없음 / 수용 / contracts/posts.yaml 1행 / PM
- 2026-12-21 [리뷰 처리] 명세 리뷰 2회차 / C1(MEDIUM) 정렬 줄이 게시글 없음, 마지막 페이지를 넘음 화면에서 보이는지 검증이 없음 / 수용 / tasks.md T004(게시글 없음은 E2E만), quickstart.md 시나리오 9 / PM
- 2026-12-21 [리뷰 처리] 명세 리뷰 2회차 / C2(LOW) 2페이지에서 정렬을 바꾸면 1페이지로 가는지 E2E 확인이 없음 / 수용 / tasks.md T004 / PM
- 2026-12-21 [리뷰 처리] 명세 리뷰 2회차 / Q1 방문자가 정렬 목록에서 머리글 "로그인"으로 로그인한 뒤 돌아온 목록의 정렬 / 에스컬레이션. 사용자가 "고른 정렬 그대로"(지금 동작 유지)로 결정 / spec.md CB-D-029 문구 보완, plan.md 3절 "정렬 유지", tasks.md T004(게시글 없음은 E2E만), quickstart.md 시나리오 9 / PM
- 2026-12-21 [상태 변경] 명세 리뷰 종료(2회차, CRITICAL 0, HIGH 0) / PM
- 2026-12-21 [상태 변경] draft PR https://github.com/khghouse/loop-harness/pull/34 / PM
- 2026-12-21 [리뷰 처리] 바로잡음 / 명세 리뷰 2회차 Q1 항목의 반영 위치에 붙은 "(게시글 없음은 E2E만)"은 C1 항목에만 해당합니다 / PM
- 2026-12-21 [결정] 사용자 / 기능 명세 확정 / plan.md 상태 / PM
- 2026-12-21 [상태 변경] 명세 확정 커밋 `e0b62b9` / PM
- 2026-12-21 [상태 변경] QA 테스트 케이스 작성(QC-001부터 QC-019, 탐색 9항목). PM에게 스펙 밖 요구사항 확인을 요청합니다 / qa-cases.md / QA
- 2026-12-21 [리뷰 처리] QA 테스트 케이스(4db65c8) 확인 / QC-001~QC-019, 탐색 9항목 / 스펙에 없는 요구사항 없음. QC-017의 `/?sort=`, `/?sort=VIEWS`는 plan.md 3절 "화면이 주소를 읽는 법"(세 값이 아니면 latest)에 맞고, QC-014의 기대 순서(1, 3, 4, 2, 5)는 plan.md 3절 "조회순과 조회수"와 post-reading "조회수 증가"에 맞습니다 / PM
- 2026-12-21 [상태 변경] 구현 시작. 기능 브랜치 `feature/post-sort`, PR https://github.com/khghouse/loop-harness/pull/34, 명세 확정 커밋 `e0b62b9` 확인 / 구현
- 2026-12-21 [상태 변경] 출발 상태: `scripts/check.sh` exit 1. "생성 코드가 원본(계약, SQL)과 맞는지 확인" 단계에서 실패. 명세 단계에서 계약에 `sort`를 더해 생성 코드가 아직 맞지 않는 상태라 T001로 고칩니다 / 구현
- 2026-12-21 [상태 변경] 테스트 먼저 실패 확인: T002 `go test -run 'TestListPosts_Sort|TestListPosts_InvalidSort'` → SortViews, SortComments, SortWithSearchAndPaging, InvalidSort FAIL(SortLatest는 기존 동작이라 통과). T003 `npx vitest run lib/params.test.ts` → 12 failed. T004 `npx playwright test e2e/post-sort.spec.ts` → 12 failed(정렬 줄 없음) / 구현
- 2026-12-21 [상태 변경] T008 구현 시 확인: 설치된 Next.js 문서(`migrating-to-cache-components.md`, `production-checklist.md`)대로 `searchParams`를 읽는 정렬 줄을 `Suspense` 안에 둡니다. `cacheComponents`로 숨겨진 이전 화면이 남아도 뒤로 가기 뒤 정렬 줄 선택과 검색창의 숨긴 `sort`가 그 주소의 값임을 E2E "뒤로 가기를 하면 그 주소의 정렬로 보인다"로 확인. PM에게 올릴 것 없음 / 구현
- 2026-12-21 [상태 변경] CB-US-11 체크포인트: 수용 시나리오 1~3의 테스트(`TestListPosts_SortLatest`, `TestListPosts_SortViews`, `TestListPosts_SortComments`, `TestListPosts_SortWithSearchAndPaging`, `e2e/post-sort.spec.ts` 12개) 통과. `npx playwright test e2e/post-sort.spec.ts e2e/post-list.spec.ts e2e/post-search.spec.ts` → 28 passed. `scripts/check.sh` exit 0(단위 99 passed, E2E 83 passed) / 구현
- 2026-12-21 [상태 변경] T010 quickstart: 검증 DB `community_board_quickstart`로 서버를 띄워 시나리오 1~10을 실행. API는 `curl`로 `sort` 없음과 `latest` → 5, 4, 3, 2, 1, `views` → 1, 4, 3, 2, 5, `comments` → 2, 4, 1, 5, 3, `sort=popular`, `sort=` → 400, 제목 "모임" 검색의 댓글순 → 1, 3, 최신순 → 3, 1. 화면은 브라우저에서 시나리오 1~10의 주소, 순서, 정렬 줄 선택이 기대 결과와 같음을 확인. 시나리오 9의 로그아웃은 머리글에 로그아웃이 없어 검증 DB의 세션을 지워 만들었습니다 / 구현
- 2026-12-21 [상태 변경] T011 docs ADR-0006: `grep -rln 'oapi-codegen/runtime' --include='*.go' backend` → `internal/api/server.gen.go`만. T012 docs ADR-0007: 테스트 파일, `internal/testdb/`, `internal/db/` 밖에서 SQL 문자열과 `pool.Exec/Query/QueryRow` 검색 결과 없음(grep exit 1). docs ADR-0004: `scripts/check.sh`의 생성 코드 확인 단계 통과(체크포인트 실행) / 구현
- 2026-12-21 [리뷰 처리] 코드 리뷰 1회차(`e0b62b9..aa4c695`) / 발견 사항 없음, 결정 필요 없음(CRITICAL 0, HIGH 0). 수용 시나리오 1~3 모두 "검증함" / 처리할 것 없음 / 구현
- 2026-12-21 [상태 변경] QA 기능 검증 1회차 통과 / 검증 커밋 `1020c85`(CI run 50821233761 통과, `4f952cf` check.sh exit 0, 그 뒤는 문서만 변경) / QC-001~QC-019 모두 통과, 탐색 9항목 결함 없음, 차단 결함 없음 / qa-cases.md 결과 / QA
- 2026-12-21 [상태 변경] QA 기능 검증 1회차(`1020c85`) 통과 보고 확인. QC-001~QC-019 통과, 결함 없음 / PM
- 2026-12-21 [결정] 사용자 / 기능 완료 확인 / tasks.md 완료 정의 / PM
- 2026-12-21 [상태 변경] 기능 완료. 역할 표 모두 종료 / PM
