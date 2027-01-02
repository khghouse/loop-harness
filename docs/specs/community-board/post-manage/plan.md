# 구현 계획: 게시글 관리

- 프로젝트 스펙: ../spec.md
- 다루는 시나리오: CB-US-7, CB-US-8
- 관련 요구사항: CB-FR-011, CB-FR-012, CB-FR-013, CB-FR-014, CB-FR-016(수정 화면의 취소), CB-FR-017, CB-FR-018, CB-FR-019, CB-FR-020(게시글 부분), CB-FR-021, CB-FR-022, CB-FR-037(글 수정 부분), CB-FR-038(게시글 삭제 부분)
- 상태: 확정
- 최종 갱신: 2027-01-02

## 1. 요약

게시글 작성자 본인은 상세 화면의 "수정" 버튼으로 기존 제목과 내용이 채워진 수정 화면(`/posts/{postId}/edit`)에 들어가 글을 고치고, 저장하면 상세 화면에 바뀐 내용과 "수정됨"이 보입니다. 작성자 본인과 관리자는 상세 화면의 "삭제" 버튼으로 확인 팝업을 거쳐 글을 지우고, 지운 글과 그 댓글은 목록과 상세에서 바로 사라집니다. 관리자가 남의 글을 지우면 운영 로그를 남깁니다.
Go 서버가 계약에서 생성한 API 세 개(`PUT`, `DELETE /posts/{postId}`, `GET /posts/{postId}/edit`)를 더하고, 상세 API(`GET /posts/{postId}`)가 요청한 회원의 수정, 삭제 가능 여부(`canEdit`, `canDelete`)를 줍니다. 수정 화면은 글 작성 화면의 폼을 함께 씁니다.

다루지 않는 것:

- 댓글 수정: 범위 밖(프로젝트 스펙 2절 제외).
- 운영 로그를 보는 화면: 프로젝트 스펙에 없습니다. 로그는 DB에만 남깁니다(댓글 기능과 같습니다).
- 삭제한 게시글 되살리기, 영구 삭제: 범위 밖(프로젝트 스펙 2절 제외, CB-D-008).

## 2. 관련 화면

디자인 시안이 시각의 기준이고, 와이어프레임은 구조의 기준입니다(CB-D-011). 상세 시안에서 이 기능이 다루는 것은 게시글 머리의 수정, 삭제 버튼(`<div style="display:flex;gap:8px;flex-shrink:0">`)뿐입니다. 댓글 영역은 댓글 기능이 만들었습니다.

| 화면 | 디자인 시안 | 와이어프레임 |
|---|---|---|
| 상세, 작성자 본인 | [DetailAuthor.dc.html](../../../references/design/community-board/DetailAuthor.dc.html): "수정", "삭제" 버튼 | [게시글 상세 및 댓글](../assets/p05-post-detail.png) |
| 상세, 관리자 | [DetailAdmin.dc.html](../../../references/design/community-board/DetailAdmin.dc.html): 남의 글에 "삭제"만 | — |
| 상세, 다른 회원과 방문자 | [DetailMember.dc.html](../../../references/design/community-board/DetailMember.dc.html), [DetailVisitor.dc.html](../../../references/design/community-board/DetailVisitor.dc.html): 버튼 없음 | — |
| 게시글 삭제 팝업 | [ModalDeletePost.dc.html](../../../references/design/community-board/ModalDeletePost.dc.html). 덮는 범위와 위치는 CB-D-025 | — |
| 글 수정 | [WriteEdit.dc.html](../../../references/design/community-board/WriteEdit.dc.html). 빈 항목, 최대 글자 수 화면은 작성 화면의 [WriteError.dc.html](../../../references/design/community-board/WriteError.dc.html), [WriteMax.dc.html](../../../references/design/community-board/WriteMax.dc.html)과 같습니다 | [글 작성](../assets/p06-post-form.png) |

## 3. 기술 맥락

- 언어/버전: Go 1.27, TypeScript 5.9 (Node.js 26)
- 주요 의존성: 기존과 같습니다(`net/http` ServeMux, pgx, sqlc, goose, oapi-codegen, Next.js 16 App Router, openapi-fetch). 새 의존성 없음
- 저장소: PostgreSQL 18. 기존 `posts`, `comments`를 쓰고, `admin_logs`에 게시글 삭제를 더하는 마이그레이션(00004)을 씁니다([데이터 모델](data-model.md))
- 테스트: 백엔드 `go test`(테스트 DB), 프론트엔드 Vitest, E2E Playwright(E2E DB)
- 대상 플랫폼: 데스크톱 웹 브라우저
- 프로젝트 유형: 웹 애플리케이션 (`backend/`, `frontend/`)
- 성능 목표: 없음. 프로젝트 스펙에 측정할 수 있는 비기능 요구사항이 없습니다
- 제약: `docs/tech-stack.md`의 기술 제약. 인증 정보는 `HttpOnly` 쿠키로만(브라우저 저장소 금지)
- 규모/범위: API 경로 3개 추가와 1개 변경, 마이그레이션 1개, 화면 1개(수정)와 상세의 버튼 2개, 팝업 1개

이 기능에서 정한 작은 선택:

- **API 경로:** 수정은 `PUT /posts/{postId}`(제목과 내용을 모두 보냅니다), 삭제는 `DELETE /posts/{postId}`, 수정 화면에 채울 값은 `GET /posts/{postId}/edit`입니다. 성공하면 수정과 삭제는 204(본문 없음), 수정용 읽기는 200과 `PostEditSource`입니다. 계약은 `../contracts/posts.yaml`이고 `/posts/{postId}/edit`을 진입 파일 `openapi.yaml`에 등록했습니다. 경로 매개변수 `PostId`는 `posts.yaml`과 `comments.yaml`이 함께 쓰도록 `common.yaml`로 옮겼습니다(같은 Go 패키지에 생성되어 이름이 겹치기 때문입니다).
- **수정용 읽기를 따로 두는 이유:** 상세 API는 부를 때마다 조회수를 올립니다(CB-FR-010). 수정 화면이 상세 API로 기존 값을 읽으면 수정 화면을 여는 것만으로 조회수가 오릅니다. 그래서 조회수를 올리지 않고 작성자 본인에게만 제목과 내용을 주는 읽기를 둡니다.
- **수정, 삭제 가능의 판정:** 서버가 상세 응답에 `canEdit`, `canDelete`를 정해 줍니다(data-model.md "계산 값"). 화면은 이 값으로만 버튼을 보이고, 회원의 역할이나 ID를 다루지 않습니다(댓글의 `canDelete`와 같습니다). 그래서 상세 화면은 상세 API에도 요청의 쿠키를 싣습니다.
- **검사 순서와 응답:** 상태를 바꾸는 `PUT`, `DELETE`는 회원 인증의 Origin 미들웨어를 거칩니다(맞지 않으면 403).
  - `PUT`: 로그인 확인(401) → 게시글 확인(없거나 삭제된 게시글은 404) → 권한 확인(작성자 본인이 아니면 403) → 입력값 검사(400, `fields`에 틀린 칸을 모두, `../post-writing/plan.md` "응답"과 같습니다) → 수정 → 204. 권한을 입력값 검사보다 먼저 봅니다. 남의 글에 대한 요청에 입력값 오류를 알려 줄 까닭이 없기 때문입니다. 수정은 삭제되지 않은 게시글일 때만 하고, 그사이 지워졌으면 404입니다.
  - `DELETE`: 로그인 확인(401) → 게시글 확인(404) → 권한 확인(작성자 본인도 관리자도 아니면 403) → 삭제 → 204. 동시에 두 번 지우면 한쪽은 404입니다.
  - `GET /posts/{postId}/edit`: 로그인 확인(401) → 게시글 확인(404) → 권한 확인(403) → 200. 조회수를 올리지 않습니다.
  - 정수가 아닌 `postId`는 생성 코드가 400으로 거절합니다. JSON으로 읽을 수 없는 `PUT` 본문은 생성된 핸들러가 로그인 확인 전에 400(`fields` 없음)으로 거절합니다(post-writing과 같습니다).
- **검사 코드:** 제목과 내용 검사는 작성의 `validatePost`(`internal/server/posts.go`)를 그대로 씁니다. post-writing plan.md가 "수정 기능이 같은 검사를 쓰게 되면 그때 옮깁니다"라고 했지만, 수정 핸들러도 같은 파일(`posts.go`)에 있으므로 옮기지 않습니다.
- **삭제와 운영 로그:** 삭제는 Post.deletedAt과 그 게시글의 게시됨 댓글의 Comment.deletedAt을 기록하고, 관리자가 남의 글을 지우면 AdminLog `delete_post` 한 행을 넣습니다(data-model.md Post "상태 전이", AdminLog "기록 조건", CB-D-024). 지우기와 로그는 댓글 삭제와 같이 쿼리 하나(writable CTE)로 합니다(`../comments/plan.md` "삭제와 운영 로그"). 등록 중인 댓글까지 지우기 위해, 같은 트랜잭션에서 게시글 행을 먼저 잠급니다. 쿼리 하나로는 잠금을 기다리는 동안 등록된 댓글이 그 쿼리에 보이지 않아 남습니다(사용자 결정, 2027-01-01). 트랜잭션은 가입, 로그인과 같이 핸들러에 둡니다.
- **방문자 차단:** 방문자가 수정 화면 주소를 열면 렌더링 전에 proxy가 `/login?next=<수정 화면 경로를 URL 인코딩한 값>`(예: `/login?next=%2Fposts%2F12%2Fedit`)으로 보냅니다. 판정은 글 작성 화면과 같습니다(세션 쿠키가 없으면 바로, 있으면 `GET /members/me`가 401일 때. 그 밖의 응답과 연결 실패에서는 화면을 그립니다, `../post-writing/plan.md` "방문자 차단"). 로그인하면 회원 인증의 `next` 장치로 수정 화면에 돌아옵니다(CB-FR-037). 방문자에게는 수정 버튼이 보이지 않으므로 주소를 직접 연 경우입니다.
- **수정 화면을 열 수 없는 경우:** 남의 글(관리자 포함, 수정 API 403), 없거나 삭제된 글(404), 정수가 아닌 주소는 상세의 "찾을 수 없는 게시글" 화면(`not-found.tsx`, `DetailNotFound.dc.html`)을 보입니다. 수정 버튼이 보이지 않는 사람이 주소를 직접 연 경우라 따로 화면이나 문구를 만들지 않습니다. 시안 캔버스 메모가 찾을 수 없는 게시글을 한 화면으로 보이기를 권합니다. 수정 화면의 `page.tsx`가 401을 받으면(proxy 확인 뒤 그사이 세션 만료) 위 로그인 주소로 보냅니다.
- **수정 화면:** `WriteEdit.dc.html`대로 `<title>`과 제목이 "글 수정", 제출 버튼이 "저장"이고, 입력창에 수정용 읽기의 Post.title, Post.body를 채웁니다. 글자 수 표시, 최대 글자 수까지만 남기는 입력, 최대치 안내, 빈 항목 오류 표시와 포커스, 저장 중 버튼 비활성은 작성 화면과 같습니다(`../post-writing/plan.md` 3절 "글자 수", "글자 수 표시", "빈 항목 오류 표시", "등록 중"). 처음 값이 최대 글자 수이면 처음부터 최대치 안내가 보입니다.
- **폼을 함께 쓰기:** 작성 화면의 폼(`app/posts/new/post-form.tsx`)을 두 화면이 함께 쓰도록 바꿉니다. 화면마다 다른 것은 처음 값, 부를 API(`POST /posts`, `PUT /posts/{postId}`), 제출 버튼 문구("등록", "저장"), 취소 링크, 성공과 401의 이동 주소입니다. 여러 경로가 쓰므로 `app/_components/`로 옮깁니다(`frontend/AGENTS.md` 폴더 역할). 작성 화면의 동작은 바뀌지 않아야 하고, 기존 E2E(`post-write.spec.ts`)가 그대로 통과해야 합니다.
- **저장 성공:** 204를 받으면 그 글의 상세(`/posts/{postId}`)로 갑니다. 상세 진입이라 조회수가 1 오릅니다(사용자 결정, 2026-12-16. 글 작성 뒤 상세 이동과 같습니다). 상세는 바뀐 제목, 내용과 "수정됨", 수정 시각을 보입니다(CB-FR-018, CB-D-012, 기존 상세 화면이 `updatedAt`으로 그립니다). 상세 API는 저장 뒤 한 번만 불려야 합니다. 저장 뒤 상세에서 뒤로 가기를 하면 수정 화면이나 수정 전 내용의 상세가 보이지 않아야 합니다. 수정 전 상세가 보존된 상태로 다시 보이면 post-writing QA 1회차 QC-003과 같은 종류의 결함입니다. 방법은 구현이 정하되, 상세 API를 두 번 부르지 않아야 합니다.
- **취소:** "취소"는 그 글의 상세(`/posts/{postId}`)로 가는 링크입니다(시안). 링크 이동이라 상세 진입이고 조회수가 오릅니다(CB-D-015). 아무것도 저장하지 않고, 확인 팝업은 두지 않습니다(CB-FR-016, 작성 화면과 같습니다). 고치던 내용을 브라우저 저장소에 두지 않습니다.
- **저장 중 세션 만료:** 저장에 401을 받으면 `/login?next=%2Fposts%2F<id>%2Fedit`으로 갑니다. 로그인하면 저장된 값이 채워진 수정 화면으로 돌아오고, 고치던 내용은 남지 않습니다. "하던 작업"(CB-FR-037)을 수정 화면으로 봅니다. 글 작성(사용자 결정, 2026-12-14)과 같은 판단입니다.
- **예상하지 못한 저장 응답:** 403, 404(그사이 삭제), 5xx, 네트워크 오류는 화면 정의가 없어 폼과 입력을 그대로 두고 저장 버튼을 다시 켭니다. 새 문구를 만들지 않습니다(작성 화면과 같은 판단).
- **상세의 버튼:** 시안대로 게시글 제목 오른쪽에 둡니다. `canEdit`이면 "수정"(수정 화면으로 가는 링크), `canDelete`이면 "삭제"(팝업을 여는 버튼) 순입니다. 작성자 본인에게는 둘 다(관리자의 자기 글 포함), 관리자에게 남의 글은 "삭제"만, 다른 회원과 방문자에게는 둘 다 없습니다(CB-FR-011, CB-D-003). 시안은 "삭제"를 링크(`<a>`)로 그렸지만 이동하지 않고 팝업을 여므로 `<button type="button">`으로 둡니다. 모양은 시안의 값을 따릅니다.
- **삭제 팝업:** "삭제"를 누르면 `ModalDeletePost.dc.html`의 확인 팝업을 엽니다(CB-FR-020). 화면 전체를 어둡게 덮고 가운데에 둡니다(CB-D-025). 동작은 댓글 삭제 팝업과 같습니다. 모달이고(`role="alertdialog"`, `aria-modal`, `aria-labelledby`, `aria-describedby`는 시안 그대로), 기본 포커스는 "취소"(시안 캔버스 메모)이며, "취소"와 Esc는 아무것도 하지 않고 닫고 포커스를 "삭제" 버튼으로 돌립니다. 팝업의 "삭제"를 누르면 요청이 끝날 때까지 두 버튼을 비활성으로 두고 `DELETE`를 부릅니다(`../comments/plan.md` "삭제 버튼과 팝업"). 댓글 팝업과 모양과 동작이 같으므로 한 컴포넌트로 함께 쓸지는 구현이 정합니다.
- **삭제 결과:** 204면 목록 첫 페이지(`/`)로 가고, 상세는 기록에서 목록으로 바뀝니다(replace). 목록에는 지운 글이 없어야 합니다(CB-FR-021, CB-US-8 수용 시나리오 2). 404(그사이 지워짐)도 같습니다. 401이면 `/login?next=%2Fposts%2F<id>`로 갑니다(댓글 삭제와 같습니다). 403, 5xx, 네트워크 오류는 화면 정의가 없어 팝업을 닫고 상세를 그대로 둡니다. 새 문구를 만들지 않습니다.
- **삭제 뒤 남은 화면:** 삭제 뒤에 보이는 어떤 목록에도 지운 글이 보이지 않아야 합니다. 삭제 뒤 목록에서 뒤로 가기로 상세 전 화면(예: 삭제 전에 보던 목록)에 돌아가도 같습니다. 보존된 이전 목록에 지운 글이 남아 있으면 post-writing QA 1회차 QC-003과 같은 종류의 결함입니다. 방법은 구현이 정하되, 다른 상세 API를 부르게 해 조회수를 올리지 않아야 합니다(CB-D-015). 지운 글의 상세 주소를 열면 찾을 수 없는 게시글 화면입니다(기존 상세 화면의 404 처리).
- **응답을 기다리다 떠날 때:** 응답을 기다리다 화면을 떠나면, 요청은 그대로 처리되고 늦게 온 응답은 보고 있는 화면을 옮기거나 오류를 보이지 않습니다(사용자 결정, 2026-12-31). 응답 전에 그 상세로 돌아왔으면 떠나지 않은 것으로 봅니다(사용자 결정, 2027-01-02). 저장한 뒤 고치기 전 내용의 상세가 보이면 한 번만 다시 받아 저장한 내용을 보입니다. 이때 조회수가 1 오르는 것은 저장 뒤의 상세 진입과 같고, 쓰던 댓글은 남깁니다(사용자 결정, 2027-01-02).
- **목록의 댓글 수와의 관계:** 목록의 `[n]`은 상세에서 본 댓글 수(댓글 기능의 `lib/comment-counts.ts`)와 목록 응답의 수 가운데 나중에 받은 것입니다. 삭제 뒤 목록은 새로 받은 목록이므로 따로 다루지 않습니다.
- **관리자:** 관리자도 자기 글은 회원과 같이 수정하고 삭제합니다(CB-D-004). 남의 글은 삭제만 합니다(CB-D-003). 자기 글을 지우면 운영 로그를 남기지 않습니다(CB-D-024).
- **시안의 "제안" 문구:** 사용자 결정(2026-12-16)입니다. 문구는 시안 파일의 것을 그대로 씁니다.
  - 삭제 팝업(`ModalDeletePost.dc.html`): 제목 "게시글을 삭제할까요?", 설명 "이 글에 달린 댓글 N개도 함께 삭제돼요. 삭제한 뒤에는 되돌릴 수 없어요." N은 data-model.md "계산 값"의 함께 삭제되는 댓글 수입니다. 댓글이 0개면 앞 문장을 빼고 "삭제한 뒤에는 되돌릴 수 없어요."만 보입니다. 상세의 "댓글 N"은 댓글 영역의 상태이므로, 팝업이 그 값을 읽는 방법(예: 댓글 기능의 `lib/comment-counts.ts`)은 구현이 정합니다.
  - 수정 화면: 작성 화면에서 채택한 제안 문구(빈 항목 안내, 최대치 안내, 제목 칸 글자 수)를 그대로 씁니다(`../post-writing/plan.md` 3절 "시안의 제안 문구").
- **API 호출 위치:** 상세의 게시글과 수정 화면의 처음 값은 `page.tsx`(서버용 클라이언트 `api`, 요청의 쿠키 실음)가 읽습니다. 저장과 삭제는 Client Component가 브라우저용 클라이언트(`browserApi`)로 같은 출처의 `/api`를 부릅니다. 세션 쿠키는 브라우저가 싣습니다.

## 4. 규칙 점검

| 규칙 | 설계 전 | 설계 후 |
|---|---|---|
| AGENTS.md 생성 코드는 고치지 않고 원본(계약, SQL)을 고쳐 다시 생성 | 통과 | 통과. `posts.yaml`, `comments.yaml`, `common.yaml`, `openapi.yaml`, `posts.sql`, 마이그레이션을 고치고 생성 |
| AGENTS.md 완료 판정은 `scripts/check.sh` exit code | 통과 | 통과. quickstart 자동 검증이 이 명령 |
| docs ADR-0001 표준 ServeMux, Next.js App Router | 통과 | 통과 |
| docs ADR-0002 PostgreSQL, sqlc, goose | 통과 | 통과. 테이블 변경은 goose 마이그레이션, 쿼리는 sqlc |
| docs ADR-0003 서버 세션과 쿠키, Origin 확인, `/api` 전달 | 통과 | 통과. 권한은 세션으로 정하고, `PUT`, `DELETE`는 기존 Origin 미들웨어를 거칩니다 |
| docs ADR-0004 계약 먼저, 양쪽 코드 생성 | 통과 | 통과. 계약을 먼저 고치고 생성(T001) |
| docs ADR-0005 실제 PostgreSQL 테스트 | 통과 | 통과. 목 없음 |
| docs ADR-0006 runtime 모듈은 생성 코드만 | 통과 | 통과 |
| docs ADR-0007 sqlc 전용은 애플리케이션 코드만 | 통과 | 통과. 삭제와 로그는 sqlc 쿼리 하나, 테스트 도우미만 SQL 직접 실행 |
| docs ADR-0009 세션 24시간 절대 만료 | 통과 | 통과. 만료된 세션은 401(3절 "저장 중 세션 만료", "삭제 결과") |
| docs/tech-stack.md 표에 없는 런타임 의존성 금지 | 통과 | 통과. 새 의존성 없음 |
| docs/tech-stack.md 인증 정보는 `HttpOnly` 쿠키로만 | 통과 | 통과. 화면은 세션 ID, 회원 역할을 다루지 않고 고치던 내용도 브라우저 저장소에 두지 않습니다 |
| harness ADR-0006, ADR-0009 기능 폴더, 계약 위치 | 통과 | 통과. 계약은 `../contracts/posts.yaml` |
| harness ADR-0014, `backend/AGENTS.md` | 통과 | 통과. 서비스 계층 없음, 리소스 파일 `posts.go`. 삭제만 게시글 행을 잠그려고 트랜잭션을 씀(3절 "삭제와 운영 로그") |
| harness ADR-0014, `frontend/AGENTS.md` | 통과 | 통과. 데이터는 `page.tsx`가 가져오고, Client Component는 폼, 버튼, 팝업만 맡습니다. 두 경로가 쓰는 폼은 `app/_components/` |
| harness ADR-0015, `docs/architecture.md` 불변 조건 | 통과 | 통과. 오류 JSON 하나 유지, 새 환경 변수 없음 |
| harness ADR-0026 시나리오 테스트는 화면 이동을 사용자 조작으로 | 통과 | 통과. E2E는 목록 → 상세 → 수정 → 저장 → 뒤로 가기, 상세 → 삭제 → 목록 → 뒤로 가기를 클릭과 뒤로 가기로 따릅니다 |
| CB-D-003, CB-D-004, CB-D-008, CB-D-024 | 통과 | 통과. 관리자는 남의 글 삭제만, 자기 글은 수정과 삭제, 보관, 운영 로그 조건(data-model.md) |
| CB-D-011 디자인 시안이 시각의 기준, 제안 문구 채택 기록 | 통과 | 통과. 2절 표의 시안 파일, 3절 "시안의 제안 문구" |
| CB-D-012 "수정됨" 옆 수정 시각 | 통과 | 통과. 기존 상세 화면이 그립니다 |
| CB-D-015 뒤로 가기, 링크의 조회수 | 통과 | 통과. 수정 화면은 조회수를 올리지 않는 읽기를 쓰고, 저장과 취소 뒤 상세는 진입(3절 "저장 성공", "취소") |
| CB-D-022 공백만 있는 값 | 통과 | 통과. 작성과 같은 검사(data-model.md Post.title, Post.body) |
| CB-D-025 확인 팝업이 화면 전체를 덮음 | 통과 | 통과. 3절 "삭제 팝업" |

## 5. 구조

### API 계약

| 계약 파일 | 메서드 | 경로 | 시나리오 |
|---|---|---|---|
| ../contracts/posts.yaml | GET | /posts/{postId} | CB-US-7, CB-US-8. 세션 쿠키를 받고 `PostDetail`에 `canEdit`, `canDelete`를 더함 |
| ../contracts/posts.yaml | PUT | /posts/{postId} | CB-US-7 |
| ../contracts/posts.yaml | DELETE | /posts/{postId} | CB-US-8 |
| ../contracts/posts.yaml | GET | /posts/{postId}/edit | CB-US-7 |
| ../contracts/openapi.yaml | — | `/posts/{postId}/edit`을 `$ref`로 등록 | CB-US-7 |
| ../contracts/common.yaml | — | 경로 매개변수 `PostId`를 옮겨 옴. `Error.fields`, `FieldError.reason` 설명에 게시글 수정을 더함(값은 바뀌지 않습니다) | CB-US-7 |
| ../contracts/comments.yaml | — | `PostId`를 `common.yaml`에서 참조(동작은 바뀌지 않습니다) | — |

### 이 기능의 문서

```
docs/specs/community-board/post-manage/
├── plan.md
├── data-model.md
├── quickstart.md
├── tasks.md
├── qa-cases.md      # QA가 씁니다
└── progress.md
```

### 소스 코드

```
docs/specs/community-board/contracts/
  posts.yaml, openapi.yaml, common.yaml, comments.yaml   # PM이 고쳤습니다
backend/
  db/migrations/00004_add_post_to_admin_logs.sql          # admin_logs.post_id, action CHECK
  db/queries/posts.sql                                    # ViewPost에 author_id, 작성자 읽기(수정용 읽기 겸), 수정, 삭제와 운영 로그
  internal/db/                                            # sqlc 생성 코드
  internal/api/*.gen.go                                   # 생성 코드
  internal/server/posts.go, posts_test.go                 # GetPost 권한 값, UpdatePost, DeletePost, GetPostForEdit
  internal/server/comments.go                             # PostId 생성 타입 이름이 바뀌면(필요하면)
  internal/testdb/                                        # 필요한 도우미
frontend/
  lib/api/schema.gen.ts
  proxy.ts                                                # /posts/{id}/edit 방문자 차단
  app/_components/post-form.tsx                           # app/posts/new/post-form.tsx를 옮겨 작성과 수정이 함께 씀
  app/posts/new/page.tsx                                  # 옮긴 폼을 씀
  app/posts/[postId]/page.tsx                             # 쿠키를 실어 상세를 읽고 버튼을 그림
  app/posts/[postId]/post-actions.tsx                     # 수정 링크, 삭제 버튼과 팝업(Client Component)
  app/posts/[postId]/edit/page.tsx                        # 수정 화면
  app/posts/[postId]/comments.tsx                         # 삭제 팝업이 읽을 댓글 수를 알림
  lib/comment-counts.ts                                   # 팝업이 댓글 수를 읽는 데 쓰면
  e2e/db.ts                                               # 게시글, 댓글 상태와 운영 로그 읽기 도우미
  e2e/post-manage.spec.ts
```

## 6. 관련 결정

- [docs ADR-0003 인증](../../../decisions/0003-authentication.md)
- [docs ADR-0004 API 계약](../../../decisions/0004-api-contract.md), [docs ADR-0007 sqlc 전용 규칙의 범위](../../../decisions/0007-sqlc-only-rule-scope.md)
- [docs ADR-0009 세션 만료](../../../decisions/0009-session-lifetime.md)
- 프로젝트 스펙 CB-D-003, CB-D-004: 관리자는 남의 글을 지우고, 자기 글은 회원과 같이 다룸
- 프로젝트 스펙 CB-D-008: 지운 글은 보관
- 프로젝트 스펙 CB-D-011: 디자인 시안이 시각의 기준
- 프로젝트 스펙 CB-D-012: "수정됨" 옆 수정 시각
- 프로젝트 스펙 CB-D-015: 뒤로 가기, 링크의 조회수
- 프로젝트 스펙 CB-D-022: 공백만 있는 제목, 내용
- 프로젝트 스펙 CB-D-024: 운영 로그에는 관리자가 남의 콘텐츠를 지운 것만
- 프로젝트 스펙 CB-D-025: 확인 팝업이 화면 전체를 덮음

## 7. 복잡도 기록

위반 없음.
