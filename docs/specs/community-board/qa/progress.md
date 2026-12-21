# 진행 기록: 커뮤니티 게시판 통합 검증

<!-- 역할 표는 바뀌면 고칩니다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않습니다. 규칙은 harness/roles/README.md, 통합 검증은 harness/roles/qa.md "통합 검증"과 harness/integration/pr.md "통합 검증". -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| QA | QA qa | local_ffb046b7-9e12-43d2-8824-de5378892183 | 2026-12-15 | 종료 |
| QA | QA qa | local_6ce40fa1-386a-4832-8f8e-aa7ebe87cc18 | 2026-12-18 | 종료 |
| QA | QA qa | local_54bfad4b-1b4a-44d8-b910-45b98319fc08 | 2026-12-22 | 진행 |

## 로그

<!--
형식: - <YYYY-MM-DD> [종류] 내용
종류: 리뷰 처리, 이슈, 에스컬레이션, 결정, 상태 변경
- 리뷰 처리: 출처 / 지적 / 판단(수용, 반려, 에스컬레이션)과 근거 / 반영(커밋 또는 파일) / 처리한 역할
- 결정: 결정한 사람 / 내용 요약 / 기록 위치(문서와 ID)
-->

- 2026-12-15 [상태 변경] P1 통합 검증 시작. 묶음 `p1`(CB-US-1~5: post-reading, member-auth, post-writing 모두 완료). 검증 브랜치 `qa/p1`, worktree `.claude/worktrees/qa-p1`, 출발 커밋 `origin/main` 837d482 / QA
- 2026-12-15 [상태 변경] integration.md 작성(교차 흐름 QC-001~QC-003, 기능별 수용 시나리오 회귀 25건) / QA
- 2026-12-15 [결정] 사용자 / post-writing 회고의 약점 두 건(E2E 이동 경로 규칙, `waitForLoadState("networkidle")`)을 follow-ups.md에 "열림"으로 기록합니다. 하네스 총괄 세션(local_c09f9a8b-e809-47ef-a70a-13ffa9a2a454)이 사용자 답("넘겨줘")을 전달했습니다. 통합 검증의 결함이 아니므로 [이슈]로 올리지 않고 검증 범위에 넣지 않습니다 / follow-ups.md
- 2026-12-15 [상태 변경] draft PR https://github.com/khghouse/loop-harness/pull/12 / QA
- 2026-12-15 [상태 변경] 1회차 검증 대상 `origin/main` 837d482. main push CI run 49328860375 success 확인(`gh run list --branch main`) / QA
- 2026-12-15 [상태 변경] 1회차 검증 완료(837d482). 교차 흐름 QC-001~QC-003 통과 3, 기능별 회귀 25건 통과 25. 실패 0, 미확인 0. 결과는 integration.md "결과" / QA
- 2026-12-15 [상태 변경] 탐색 결과. 로그인 상태가 새로고침과 주소 직접 입력(`/posts/new`)에서 유지됨. 로그인한 회원이 `/login`, `/signup`, `/login?next=%2Fposts%2Fnew`를 열면 `/`로 감(member-auth plan "로그인한 회원의 가입, 로그인"). 한 계정이 잠겨도 다른 계정은 로그인됨. 등록 뒤 뒤로 가기는 작성 화면이 아니라 목록, 새로고침 뒤에도 목록과 상세가 일치. 로그인 직후 뒤로 가기는 로그인 화면 대신 목록(`/`)이 열림. 로그인 화면이 로그인한 회원을 목록으로 보내는 동작과 같아 결함으로 보지 않음 / QA
- 2026-12-15 [상태 변경] 판정: 통과. 차단 결함 없음, 그 밖의 결함 없음 / QA
- 2026-12-18 [상태 변경] P2 통합 검증 시작. 묶음 `p2`(CB-US-6~9: comments, post-manage 모두 완료, 역할 표 "종료"). 회귀에 P1 기능(post-reading, member-auth, post-writing)의 수용 시나리오 케이스도 넣음. 검증 브랜치 `qa/p2`, worktree `.claude/worktrees/qa-p2`, 출발 커밋 `origin/main` 650c19a / QA
- 2026-12-18 [상태 변경] integration.md에 P2 교차 흐름 QC-004~QC-007, 기능별 회귀(P1 25건, comments 9건, post-manage 7건), 탐색 항목 작성 / QA
- 2026-12-18 [상태 변경] draft PR https://github.com/khghouse/loop-harness/pull/29 / QA
- 2026-12-18 [상태 변경] p2 1회차 검증 대상 `origin/main` 650c19a. main push CI run 50179734125 success(문서만 바뀌어 검증 단계 건너뜀). 바로 앞 20f6cd0과의 차이는 `harness/` 문서 2개뿐이고, 20f6cd0의 run 50178502242는 "검증 명령" success. post-manage 머지 cb78ce7의 run 50031406681은 E2E `post-manage.spec.ts:179` 실패였고, setup progress.md 2026-12-18 결정대로 그 E2E는 별도 수정 PR로 고침(가끔 실패하는 테스트, 기능 결함 여부는 이 검증에서 그 케이스로 확인) / QA
- 2026-12-18 [상태 변경] p2 1회차 검증 완료(650c19a). 교차 흐름 QC-004~QC-007 통과 4, P2 기능 회귀 16건 통과 16(comments 9, post-manage 7), P1 기능 회귀 25건 통과 25. 실패 0, 미확인 0. 결과는 integration.md "결과" / QA
- 2026-12-18 [상태 변경] P2 탐색 결과. 한 창에서 글을 지운 뒤 다른 창에 열어 둔 상세에서 댓글을 등록하면 입력이 남고 버튼이 다시 켜지며 댓글은 생기지 않음(comments plan "예상하지 못한 등록 응답"), 그 창의 "수정"은 찾을 수 없는 게시글 화면. 글 삭제로 2페이지가 없어진 뒤 `/?page=2`는 "2페이지에는 게시글이 없어요"와 1페이지 묶음, 이전과 다음 비활성. 수정 화면을 주소로 연 뒤 저장하고 다시 "수정"을 누르면 저장한 값이 채워짐(3회, CI에서 가끔 실패하는 E2E `post-manage.spec.ts:179`와 같은 경로). 댓글 등록 뒤 목록과 뒤로 가기에서 `[n]`과 "댓글 N"이 어긋나지 않음. 관리자가 쓴 글과 댓글은 다른 회원에게 닉네임 "운영자"로 보이고 수정, 삭제 버튼이 없음 / QA
- 2026-12-18 [에스컬레이션] 접근 가능한 이름이 두 번 읽힘(결함이 아니라 질문, 스펙과 기능 명세에 접근성 이름 요구가 없음). 재현: 로그인한 회원이 목록에서 상세 하나를 열고 "목록으로"를 누른 뒤 다른 상세를 엶. 댓글 입력창의 이름이 "댓글 입력 댓글 입력"이 되고 `#c-input`이 문서에 2개(하나는 숨겨진 이전 화면). 글 작성 화면을 거친 뒤 수정 화면의 제목 칸도 "제목 제목". `next.config.ts`의 `cacheComponents: true`로 이전 화면이 숨겨진 채 DOM에 남아 `id`와 `label for`가 겹치는 것으로 보임. `aria-describedby`는 이번 확인에서 보이는 요소를 가리킴. 고칠지, `follow-ups.md`에 남길지 사용자에게 올림 / QA
- 2026-12-18 [상태 변경] 판정: 통과. 차단 결함 없음, 그 밖의 결함 없음, 사용자 질문 1건(접근 가능한 이름 중복) / QA
- 2026-12-18 [결정] 사용자 / 접근 가능한 이름 중복(`cacheComponents: true`로 숨겨진 이전 화면의 `id`, `label for` 중복)은 이번에 고치지 않고 후속 일로 남김 / follow-ups.md
- 2026-12-18 [상태 변경] P2 통합 검증 완료. 판정 통과(650c19a), 질문 1건은 후속 일로 남김. 역할 표 "종료" / QA
- 2026-12-22 [상태 변경] P3 통합 검증 시작. 묶음 `p3`(CB-US-10, CB-US-11: post-search, post-sort 모두 완료, 역할 표 "종료"). 회귀에 P1, P2 기능의 수용 시나리오 케이스도 넣음. 검증 브랜치 `qa/p3`, worktree `.claude/worktrees/qa-p3`, 출발 커밋 `origin/main` b7d0f3c / QA
- 2026-12-22 [상태 변경] draft PR https://github.com/khghouse/loop-harness/pull/35 / QA
- 2026-12-22 [상태 변경] p3 1회차 검증 대상 `origin/main` b7d0f3c(post-sort 머지). main push CI run 50826572286 success(검증 명령 실행, 7m38s) 확인(`gh run list --branch main`) / QA
- 2026-12-22 [상태 변경] p3 1회차 진행(b7d0f3c). 교차 흐름 QC-008~QC-010 통과 3, P3 기능 회귀 10건 통과 10(post-search 4, post-sort 6). P1, P2 기능 회귀는 이어서 실행 / QA
