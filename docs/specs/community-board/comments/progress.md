# 진행 기록: 댓글

<!-- 역할 표는 바뀌면 고칩니다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않습니다. 규칙은 harness/roles/README.md. -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| PM | PM comments | local_39af6301-e3d2-45cd-bc49-2e40d7772493 | 2026-12-15 | 진행 중 |
| 구현 | 구현 comments | local_2b304311-c27d-49ae-9553-740c54c4b50f | 2026-12-15 | 진행 중 |
| QA | QA comments | local_00324c00-bb9b-44f8-8e56-d61d65bb4644 | 2026-12-15 | 진행 중 |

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
