# 진행 기록: 게시글 열람

<!-- 역할 표는 바뀌면 고친다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않는다. 규칙은 harness/roles/README.md. -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| PM | Community board post reading | local_c214da6e-ac92-4a42-9344-abf55e878ef0 | 2026-11-30 | 진행 중 |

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
