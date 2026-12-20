# 후속 일: 커뮤니티 게시판

<!-- 기능 범위 밖으로 미룬 일의 목록입니다(harness ADR-0022). PM이 "이 기능에서 하지 않음"으로 정할 때 덧붙입니다. 이미 쓴 항목은 상태 칸만 고칩니다. 기능에 넣을지는 사용자가 정합니다. -->

| 기록일 | 출처 | 내용 | 상태 |
|---|---|---|---|
| 2026-12-14 | post-writing, QA 1회차 QC-018 4단계 | 백엔드에 연결하지 못하면 공통 머리글의 회원 확인(`getMe`)이 실패해 모든 화면이 서버 오류가 됩니다. 회원 인증 때부터의 동작이라 이 기능에서 고치지 않았습니다 | 열림 |
| 2026-12-14 | post-writing, 코드 리뷰 1회차 D1 | `frontend/AGENTS.md` 스타일 규칙은 색, 글꼴, 간격만 토큰으로 제한합니다. 줄 높이(`leading-[1.7]`)도 토큰으로만 쓰도록 넓힐지 정합니다. 다룰 곳은 `harness/conventions/README.md` | 처리함(https://github.com/khghouse/loop-harness/pull/15) |
| 2026-12-15 | post-writing 회고(하네스 총괄) | E2E가 시나리오의 실제 이동 경로를 건너뛰어 결함을 놓쳤습니다. post-writing QA 1회차 QC-003 실패(등록 뒤 목록에 새 글이 바로 보이지 않음)는 E2E가 `page.goto("/")`로 목록을 새로 불러와 테스트와 코드 리뷰를 모두 통과했습니다. 테스트는 고쳤습니다(`frontend/e2e/post-write.spec.ts`의 `goBack`, 머리글로 목록 열기). frontend 테스트 규칙에 "E2E는 시나리오의 실제 이동 경로(클릭, 뒤로 가기)를 따르고, `page.goto`로 화면을 새로 불러와 건너뛰지 않는다"를 넣을지 정합니다. 기존 D1(줄 높이 토큰)과 함께 P2 전에 frontend 테스트 규칙 세팅 작업으로 처리할 후보입니다 | 처리함(https://github.com/khghouse/loop-harness/pull/15) |
| 2026-12-15 | post-writing 회고(하네스 총괄) | `frontend/e2e/post-write.spec.ts` 32, 63, 90행이 `waitForLoadState("networkidle")`을 씁니다(CI 수정 커밋 5d8a460). Playwright 타입 정의(`playwright-core` `types.d.ts`)는 `networkidle`을 DISCOURAGED로 표시하고 web assertion으로 기다리라고 합니다. 코드 리뷰 2회차는 지적하지 않았습니다. 테스트를 고치고, frontend 테스트 규칙에 금지 항목으로 넣을지 정합니다. 기존 D1(줄 높이 토큰)과 함께 P2 전에 frontend 테스트 규칙 세팅 작업으로 처리할 후보입니다 | 처리함(https://github.com/khghouse/loop-harness/pull/15) |
| 2026-12-18 | P2 통합 검증 1회차(650c19a) 질문 | 화면 낭독기(스크린 리더)가 입력칸 이름을 두 번 읽습니다. 로그인한 회원이 상세를 열고 "목록으로"를 누른 뒤 다른 상세를 열면 댓글 입력칸 이름이 "댓글 입력 댓글 입력"이 되고 `#c-input`이 문서에 2개가 됩니다. 글 작성 화면을 거친 뒤 수정 화면의 제목 칸도 "제목 제목"이 됩니다. `frontend/next.config.ts`의 `cacheComponents: true`로 이전 화면이 숨겨진 채 남아 `id`와 `label for`가 겹치는 것으로 보입니다. 스펙과 기능 명세에 접근성 이름 요구가 없어 결함으로 보지 않았습니다 | 열림 |
| 2026-12-21 | post-search, QA 1회차(e59b219) 탐색 질문 | 아주 긴 검색어(예: `가` 1,000자)로 검색해 결과가 없으면, 검색 결과 없음 안내 제목("‘<검색어>’ 검색 결과가 없어요")이 줄바꿈 없이 상태 영역 양쪽 밖으로 넘쳐 앞뒤가 잘려 보입니다. 검색어 길이 제한이 없고(post-search data-model.md 검색 조건.q) 스펙과 시안(`ListEmpty.dc.html`)이 긴 검색어의 모양을 정하지 않았습니다. 사용자가 이 기능에서 고치지 않기로 했습니다 | 열림 |

<!-- 상태: 열림 / 처리함(<기능 폴더 또는 PR>) / 하지 않음(<이유>) -->
