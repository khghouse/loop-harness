# 진행 기록: 게시글 작성

<!-- 역할 표는 바뀌면 고칩니다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않습니다. 규칙은 harness/roles/README.md. -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| PM | PM post-writing | local_f169b573-d408-4875-b113-da050601588f | 2026-12-14 | 진행 중 |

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
