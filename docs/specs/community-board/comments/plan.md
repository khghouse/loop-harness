# 구현 계획: 댓글

- 프로젝트 스펙: ../spec.md
- 다루는 시나리오: CB-US-6, CB-US-9
- 관련 요구사항: CB-FR-020(댓글 부분), CB-FR-023, CB-FR-024, CB-FR-025, CB-FR-026, CB-FR-037(댓글 작성 부분), CB-FR-038(댓글 삭제 부분), CB-FR-040
- 상태: 확정
- 최종 갱신: 2027-01-02

## 1. 요약

게시글 상세 아래에 댓글 영역을 더합니다. 누구나 댓글 전체를 오래된 순으로 보고, 회원은 하단 입력창에서 1~500자의 댓글을 등록합니다. 방문자의 입력창과 등록 버튼은 로그인 화면으로 가는 링크이고, 로그인하면 상세로 돌아옵니다. 댓글 작성자 본인과 관리자는 확인 팝업을 거쳐 댓글을 지우고, 관리자가 남의 댓글을 지우면 운영 로그를 남깁니다.
Go 서버가 계약에서 생성한 댓글 API 세 개(`GET`, `POST /posts/{postId}/comments`, `DELETE /comments/{commentId}`)를 제공합니다. 상세 화면(Server Component)이 처음 댓글을 가져오고, 등록과 삭제는 Client Component가 브라우저용 클라이언트로 부른 뒤 응답에 담긴 댓글 전체로 목록을 바꿉니다.

다루지 않는 것:

- 게시글 수정, 삭제(CB-US-7, CB-US-8): 다음 기능 post-manage(사용자 결정, 2026-12-15). 상세의 수정, 삭제 버튼과 게시글 삭제 팝업, 게시글과 함께 지워지는 댓글(CB-FR-022), 게시글 삭제의 운영 로그는 그 기능이 만듭니다.
- 댓글 수정, 대댓글: 범위 밖(프로젝트 스펙 2절 제외).
- 운영 로그를 보는 화면: 프로젝트 스펙에 없습니다. 로그는 DB에만 남깁니다.

## 2. 관련 화면

디자인 시안이 시각의 기준이고, 와이어프레임은 구조의 기준입니다(CB-D-011). 시안 파일에서 이 기능이 다루는 것은 댓글 영역(`<section aria-labelledby="c-title">`)과 댓글 삭제 팝업뿐입니다. 상세의 수정, 삭제 버튼(`DetailAuthor.dc.html`, `DetailAdmin.dc.html` 머리 부분)은 post-manage가 다룹니다.

| 화면 | 디자인 시안 | 와이어프레임 |
|---|---|---|
| 상세의 댓글, 방문자 | [DetailVisitor.dc.html](../../../references/design/community-board/DetailVisitor.dc.html): 삭제 버튼 없음, 입력창 자리의 로그인 링크 | [게시글 상세 및 댓글](../assets/p05-post-detail.png) |
| 상세의 댓글, 회원 | [DetailMember.dc.html](../../../references/design/community-board/DetailMember.dc.html): 자기 댓글에만 삭제 버튼, 입력 중인 글자 수 | — |
| 상세의 댓글, 게시글 작성자 | [DetailAuthor.dc.html](../../../references/design/community-board/DetailAuthor.dc.html): 댓글 영역은 회원과 같습니다(자기 댓글에만 삭제) | — |
| 상세의 댓글, 관리자 | [DetailAdmin.dc.html](../../../references/design/community-board/DetailAdmin.dc.html): 모든 댓글에 삭제 버튼 | — |
| 댓글 삭제 팝업 | [ModalDeleteComment.dc.html](../../../references/design/community-board/ModalDeleteComment.dc.html) | — |

## 3. 기술 맥락

- 언어/버전: Go 1.27, TypeScript 5.9 (Node.js 26)
- 주요 의존성: 기존과 같습니다(`net/http` ServeMux, pgx, sqlc, goose, oapi-codegen, Next.js 16 App Router, openapi-fetch). 새 의존성 없음
- 저장소: PostgreSQL 18. 기존 `comments` 테이블을 쓰고, `admin_logs` 테이블을 새 마이그레이션(00003)으로 만듭니다([데이터 모델](data-model.md))
- 테스트: 백엔드 `go test`(테스트 DB), 프론트엔드 Vitest, E2E Playwright(E2E DB)
- 대상 플랫폼: 데스크톱 웹 브라우저
- 프로젝트 유형: 웹 애플리케이션 (`backend/`, `frontend/`)
- 성능 목표: 없음. 프로젝트 스펙에 측정할 수 있는 비기능 요구사항이 없습니다. 댓글은 페이지 나눔 없이 전체를 읽습니다(CB-FR-024)
- 제약: `docs/tech-stack.md`의 기술 제약. 인증 정보는 `HttpOnly` 쿠키로만(브라우저 저장소 금지)
- 규모/범위: API 경로 3개, 테이블 1개, 상세 화면의 댓글 영역과 팝업

이 기능에서 정한 작은 선택:

- **API 경로:** 게시글에 딸린 목록과 작성은 `/posts/{postId}/comments`(`GET`, `POST`), 댓글 하나를 지우는 것은 `/comments/{commentId}`(`DELETE`). 계약은 `../contracts/comments.yaml`(새 리소스 파일)이고 진입 파일 `openapi.yaml`에 두 경로를 등록했습니다.
- **응답에 댓글 전체:** 세 API 모두 성공하면 그 게시글의 댓글 전체(`CommentList`)를 줍니다. 등록, 삭제 뒤 화면은 응답으로 목록과 댓글 수를 바꿉니다. 화면을 새로 고치면(`router.refresh`) 상세 API가 다시 불려 조회수가 오르므로(CB-D-015는 뒤로 가기, 앞으로 가기, 새로고침, 링크, 주소 입력만 다룹니다) 새로 고치지 않고, Client Component가 따로 목록을 가져오지도 않습니다. 상태를 바꾸는 요청의 응답을 화면에 쓰는 것은 `frontend/AGENTS.md`의 "Client Component에서는 데이터를 가져오지 않습니다" 안으로 봅니다(사용자 결정, 2026-12-15. post-writing도 `POST` 응답의 `id`를 씁니다). 다른 사람이 그사이 단 댓글도 함께 보입니다.
- **삭제 권한의 판정:** 서버가 댓글마다 `canDelete`를 정해 줍니다(data-model.md "계산 값"). 화면은 이 값으로만 삭제 버튼을 보이고, 회원의 역할이나 ID를 다루지 않습니다. 세션의 회원을 읽는 쿼리(`GetSessionMember`)에 역할을 더합니다. 기존 호출부는 그대로 동작합니다.
- **검사 순서와 응답:** 상태를 바꾸는 `POST`, `DELETE`는 회원 인증의 Origin 미들웨어를 거칩니다(맞지 않으면 403).
  - `POST`: 로그인 확인(401) → 입력값 검사(400, `fields`에 `body` `invalid`) → 게시글 확인(없거나 삭제된 게시글은 404) → 넣기 → 201. 게시글 확인과 넣기는 쿼리 하나로 합니다(삭제되지 않은 게시글일 때만 넣습니다). 그 사이 게시글이 지워져도 삭제된 게시글에 댓글이 달리지 않습니다.
  - `DELETE`: 로그인 확인(401) → 댓글 확인(없거나, 이미 삭제됐거나, 게시글이 삭제된 댓글은 404) → 권한 확인(작성자 본인도 관리자도 아니면 403) → 삭제 → 200.
  - `GET`: 로그인은 필요 없습니다. 없거나 삭제된 게시글은 404, 정수가 아닌 `postId`는 400(생성 코드)입니다. 조회수를 올리지 않습니다.
  - JSON으로 읽을 수 없는 본문은 생성된 핸들러가 로그인 확인 전에 400(`fields` 없음)으로 거절합니다(post-writing과 같습니다).
- **공백만 있는 댓글:** 비어 있는 것으로 보아 400입니다. 저장은 입력한 그대로 합니다(CB-D-023, data-model.md Comment.body). 판정은 게시글 내용과 같은 방식(앞뒤 공백을 지워 비었는지)입니다.
- **삭제와 운영 로그:** 삭제는 Comment.deletedAt만 기록합니다(CB-FR-040). 관리자가 남의 댓글을 지우면 같은 쿼리 하나에서 AdminLog 한 행을 넣습니다(data-model.md AdminLog "기록 조건", CB-D-024). 쿼리 하나(writable CTE)로 두어 트랜잭션이나 새 패키지를 만들지 않습니다(`backend/AGENTS.md` "트랜잭션으로 묶어야 하면 `internal/<도메인>`"을 피하는 방법). 동시에 두 번 지우면 한쪽은 404입니다.
- **검사 코드의 위치:** 댓글 검사와 권한 판정은 `internal/server/comments.go`에 둡니다. 게시글 내용 검사(`validatePost`)와 비슷하지만 길이가 달라, 공통 함수로 묶지 않습니다.
- **상세 화면의 데이터:** `page.tsx`가 게시글(`GET /posts/{postId}`, 조회수 1 올림)을 읽은 뒤, 요청의 쿠키를 실어 댓글(`GET /posts/{postId}/comments`)과 로그인 여부(`getAccount`)를 읽어 댓글 영역에 props로 넘깁니다. 로그인 여부는 머리글을 맞추는 `AccountSync`와 함께 요청마다 한 번만 읽으므로, 게시글이 오기 전에 읽힐 수 있습니다. 게시글이 404면 댓글을 읽지 않습니다(기존 찾을 수 없음 화면). 게시글을 읽은 뒤 댓글이 404면(그사이 게시글 삭제) 찾을 수 없음 화면으로 둡니다.
- **댓글 영역의 구성:** 시안대로 제목 "댓글 N"(N은 `items` 개수, 강조 색), 목록(`<ol>`), 입력 폼 순입니다. 댓글마다 작성자 닉네임, 작성 시각(`formatDateTime`, "2026.11.25 15:02"), 본문, 삭제 버튼 자리입니다. 본문은 줄바꿈을 그대로 보이고 긴 낱말을 줄바꿈합니다(게시글 본문과 같은 처리). 댓글이 0개면 제목 "댓글 0"과 입력 폼만 보이고 목록(`<ol>`)을 그리지 않습니다. 시안에 0개 화면이 없고, 목록 화면의 `[n]` 숨김(CB-D-013)은 목록 제목 옆에만 해당합니다.
- **입력과 글자 수:** 입력창 아래 오른쪽에 "N / 500"을 보입니다(시안, CB-FR-026). 셈과 자르기는 post-writing의 `countChars`, `limitChars`, `formatCount`(`frontend/lib/char-count.ts`)를 그대로 씁니다(data-model.md "화면의 입력값"). 최대치 안내 문구와 주의 색은 두지 않습니다. 댓글 시안에 최대치 화면이 없고, 새 문구를 만들지 않습니다. `maxlength` 속성을 쓰지 않습니다(UTF-16 단위). `label`, `id`, `placeholder`, `aria-describedby="c-count"`는 시안 그대로입니다.
- **등록:** "등록"을 누르면 요청이 끝날 때까지 버튼을 비활성으로 둡니다. 201이면 응답으로 목록을 바꾸고 입력창을 비웁니다(새 댓글은 목록 맨 아래, 글자 수 "0 / 500"). 기다리는 동안 이어 썼으면 보낸 앞부분만 지우고, 앞을 고쳐 썼으면 모두 남깁니다(사용자 결정, 2026-12-31). 등록과 삭제 요청이 겹쳐도 늦게 온 응답이 그사이의 등록과 삭제를 되돌리지 않습니다.
- **등록되지 않는 입력:** 비었거나 공백만 있는 입력을 등록하면 서버가 400을 주고, 화면은 입력을 그대로 두고 입력창에 포커스를 옮깁니다. 안내 문구는 두지 않습니다. 시안과 프로젝트 스펙에 댓글의 빈 입력 안내가 없고(CB-FR-013은 게시글), 수용 시나리오는 "등록되지 않습니다"만 정합니다. 501자는 입력에서 잘려 보낼 수 없습니다.
- **방문자의 입력창:** 방문자에게는 시안(`DetailVisitor.dc.html`)대로 입력창 자리에 로그인 링크, 등록 버튼 자리에 "등록" 링크를 둡니다. 둘 다 `/login?next=<상세 경로를 URL 인코딩한 값>`(예: `/login?next=%2Fposts%2F12`)으로 갑니다. 회원 인증의 `next` 장치(`safeNextPath`)로 로그인 뒤 상세에 돌아옵니다(CB-FR-037). 링크 이동이라 돌아온 상세는 진입이고 조회수가 오릅니다(CB-FR-010).
- **작성 중 세션 만료:** 등록이나 삭제에 401을 받으면 위와 같은 로그인 주소로 갑니다. 작성 중인 댓글은 남지 않습니다. "하던 작업"(CB-FR-037)을 상세 화면으로 봅니다(사용자 결정, 2026-12-15. post-writing의 2026-12-14 결정과 같습니다). 브라우저 저장소에 두지 않습니다.
- **삭제 버튼과 팝업:** `canDelete`인 댓글에만 "삭제" 버튼을 두고 `aria-label`은 "<닉네임> 님의 댓글 삭제"입니다(시안). 누르면 `ModalDeleteComment.dc.html`의 확인 팝업을 엽니다(CB-FR-020). 팝업은 모달이고(`role="alertdialog"`, `aria-modal`, `aria-labelledby`, `aria-describedby`는 시안 그대로), 기본 포커스는 "취소"입니다. 시안 캔버스 메모가 게시글 삭제 팝업에 권한 것을 같은 모양의 댓글 팝업에도 씁니다. "취소"와 Esc는 아무것도 하지 않고 닫고, 포커스를 누른 삭제 버튼으로 돌립니다. "삭제"를 누르면 요청이 끝날 때까지 두 버튼을 비활성으로 두고 `DELETE`를 부릅니다.
- **삭제 결과:** 200이면 팝업을 닫고 응답으로 목록과 댓글 수를 바꿉니다. 누른 버튼이 사라지므로 포커스는 댓글 제목("댓글 N")으로 옮깁니다. 404면(그사이 지워짐) 팝업을 닫고 그 댓글을 목록에서 뺍니다. 401은 "작성 중 세션 만료"와 같습니다. 403, 5xx, 네트워크 오류는 화면 정의가 없어 팝업을 닫고 목록을 그대로 둡니다. 새 문구를 만들지 않습니다(post-writing과 같은 판단).
- **예상하지 못한 등록 응답:** 403, 404, 5xx, 네트워크 오류는 입력을 그대로 두고 버튼을 다시 켭니다. 404(그사이 게시글 삭제)도 같습니다.
- **응답을 기다리다 떠날 때:** 응답을 기다리다 화면을 떠나면, 요청은 그대로 처리되고 늦게 온 응답은 보고 있는 화면을 옮기거나 오류를 보이지 않습니다(사용자 결정, 2026-12-31). 응답 전에 그 상세로 돌아왔으면 떠나지 않은 것으로 봅니다(사용자 결정, 2027-01-02).
- **목록의 댓글 수:** 등록이나 삭제 뒤 목록으로 가면(뒤로 가기, "목록으로", 머리글 링크) 그 게시글의 `[n]`이 바뀐 값이어야 합니다(CB-FR-001). post-writing은 이동 전에 `router.refresh()`로 클라이언트 캐시를 비웠지만, 상세에서 부르면 상세 API가 다시 불려 조회수가 오르므로 쓸 수 없습니다. 방법은 구현이 정하되, 상세 API를 등록, 삭제 때문에 다시 부르지 않아야 합니다(post-writing QA 1회차 QC-003과 같은 종류의 결함). 목록에서 뒤로 가기로 상세에 돌아오면 진입이 아니므로 조회수는 그대로이고(CB-D-015), 댓글 영역은 떠나기 전 상태(방금 등록하거나 지운 결과가 반영된 목록과 댓글 수)여야 합니다. 등록 전 화면으로 되돌아가 목록의 `[n]`과 상세의 "댓글 N"이 어긋나면 결함입니다.
- **관리자:** 관리자도 회원과 같이 댓글을 씁니다(CB-D-004). 모든 댓글에 삭제 버튼이 보입니다(CB-D-003).
- **시안의 "제안" 문구:** 댓글 시안의 제안 3개를 모두 채택합니다(사용자 결정, 2026-12-15). 문구는 시안 파일의 것을 그대로 씁니다.
  - 방문자 입력창 자리(`DetailVisitor.dc.html`): "댓글을 쓰려면 로그인해 주세요. 누르면 로그인 화면으로 이동해요."
  - 삭제 팝업(`ModalDeleteComment.dc.html`): 제목 "댓글을 삭제할까요?", 설명 "삭제한 댓글은 되돌릴 수 없어요."
- **API 호출 위치:** 처음 목록은 `page.tsx`(서버용 클라이언트 `api`, 쿠키 실음), 등록과 삭제는 Client Component가 브라우저용 클라이언트(`browserApi`)로 같은 출처의 `/api`를 부릅니다. 세션 쿠키는 브라우저가 싣습니다.

## 4. 규칙 점검

| 규칙 | 설계 전 | 설계 후 |
|---|---|---|
| AGENTS.md 생성 코드는 고치지 않고 원본(계약, SQL)을 고쳐 다시 생성 | 통과 | 통과. `comments.yaml`, `openapi.yaml`, `common.yaml`, `comments.sql`, `sessions.sql`, 마이그레이션을 고치고 생성 |
| AGENTS.md 완료 판정은 `scripts/check.sh` exit code | 통과 | 통과. quickstart 자동 검증이 이 명령 |
| docs ADR-0001 표준 ServeMux, Next.js App Router | 통과 | 통과 |
| docs ADR-0002 PostgreSQL, sqlc, goose | 통과 | 통과. 새 테이블은 goose 마이그레이션, 쿼리는 sqlc |
| docs ADR-0003 서버 세션과 쿠키, Origin 확인, `/api` 전달 | 통과 | 통과. 작성자와 권한은 세션으로 정하고, `POST`, `DELETE`는 기존 Origin 미들웨어를 거칩니다 |
| docs ADR-0004 계약 먼저, 양쪽 코드 생성 | 통과 | 통과. 계약을 먼저 고치고 생성(T001). 새 리소스 파일은 생성 설정에 등록 |
| docs ADR-0005 실제 PostgreSQL 테스트 | 통과 | 통과. 목 없음 |
| docs ADR-0006 runtime 모듈은 생성 코드만 | 통과 | 통과 |
| docs ADR-0007 sqlc 전용은 애플리케이션 코드만 | 통과 | 통과. 삭제와 로그는 sqlc 쿼리 하나, 테스트 도우미만 SQL 직접 실행 |
| docs ADR-0009 세션 24시간 절대 만료 | 통과 | 통과. 만료된 세션은 401(3절 "작성 중 세션 만료") |
| docs/tech-stack.md 표에 없는 런타임 의존성 금지 | 통과 | 통과. 새 의존성 없음 |
| docs/tech-stack.md 인증 정보는 `HttpOnly` 쿠키로만 | 통과 | 통과. 화면은 세션 ID, 회원 역할을 다루지 않고 작성 중인 댓글도 브라우저 저장소에 두지 않습니다 |
| harness ADR-0006, ADR-0009 기능 폴더, 계약 위치 | 통과 | 통과. 계약은 `../contracts/comments.yaml` |
| harness ADR-0014, `backend/AGENTS.md` | 통과 | 통과. 서비스 계층 없음, 리소스 파일 `comments.go`, 트랜잭션 대신 쿼리 하나 |
| harness ADR-0014, `frontend/AGENTS.md` | 통과 | 통과. 데이터는 `page.tsx`가 가져오고, Client Component는 상태와 이벤트(입력, 등록, 팝업)만 맡고 목록을 따로 가져오지 않습니다. 등록과 삭제 응답으로 상태를 바꿉니다 |
| harness ADR-0015, `docs/architecture.md` 불변 조건 | 통과 | 통과. 오류 JSON 하나 유지, 새 환경 변수 없음 |
| harness ADR-0026 시나리오 테스트는 화면 이동을 사용자 조작으로 | 통과 | 통과. E2E는 상세에서 등록, 삭제, 로그인 링크, 목록 돌아가기를 클릭과 뒤로 가기로 따릅니다 |
| CB-D-003, CB-D-004, CB-D-005, CB-D-010 | 통과 | 통과. 관리자 삭제, 관리자 작성, 오래된 순, 보관 |
| CB-D-011 디자인 시안이 시각의 기준, 제안 문구 채택 기록 | 통과 | 통과. 2절 표의 시안 파일, 3절 "시안의 제안 문구" |
| CB-D-015 뒤로 가기, 새로고침의 조회수 | 통과 | 통과. 등록, 삭제 뒤 상세 API를 다시 부르지 않습니다(3절 "응답에 댓글 전체", "목록의 댓글 수") |
| CB-D-023, CB-D-024 | 통과 | 통과. data-model.md Comment.body, AdminLog "기록 조건" |

## 5. 구조

### API 계약

| 계약 파일 | 메서드 | 경로 | 시나리오 |
|---|---|---|---|
| ../contracts/comments.yaml | GET | /posts/{postId}/comments | CB-US-6, CB-US-9 |
| ../contracts/comments.yaml | POST | /posts/{postId}/comments | CB-US-6 |
| ../contracts/comments.yaml | DELETE | /comments/{commentId} | CB-US-9 |
| ../contracts/openapi.yaml | — | 위 두 경로를 `$ref`로 등록 | CB-US-6, CB-US-9 |
| ../contracts/common.yaml | — | `Error.fields`, `FieldError.reason` 설명에 댓글 작성을 더함(값은 바뀌지 않습니다) | CB-US-6 |

### 이 기능의 문서

```
docs/specs/community-board/comments/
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
  comments.yaml, openapi.yaml, common.yaml     # PM이 고쳤습니다
backend/
  db/migrations/00003_create_admin_logs.sql    # admin_logs
  db/queries/comments.sql                      # 목록, 넣기, 하나 읽기, 삭제와 운영 로그
  db/queries/sessions.sql                      # GetSessionMember에 role
  internal/db/                                 # sqlc 생성 코드
  internal/api/generate.go, server.cfg.yaml    # comments.yaml 생성 등록
  internal/api/*.gen.go                        # 생성 코드
  internal/server/comments.go, comments_test.go
  internal/testdb/                             # 관리자, 댓글 넣기 도우미(필요하면)
frontend/
  lib/api/schema.gen.ts
  app/posts/[postId]/page.tsx                  # 댓글과 로그인 여부를 읽어 넘김
  app/posts/[postId]/comments.tsx              # 댓글 영역(Client Component): 목록, 입력, 삭제 팝업
  e2e/db.ts                                    # 관리자, 댓글, 운영 로그 도우미
  e2e/comments.spec.ts
```

## 6. 관련 결정

- [docs ADR-0003 인증](../../../decisions/0003-authentication.md)
- [docs ADR-0004 API 계약](../../../decisions/0004-api-contract.md), [docs ADR-0007 sqlc 전용 규칙의 범위](../../../decisions/0007-sqlc-only-rule-scope.md)
- [docs ADR-0009 세션 만료](../../../decisions/0009-session-lifetime.md)
- 프로젝트 스펙 CB-D-003, CB-D-004: 관리자는 모든 댓글을 지우고, 회원 권한을 모두 가짐
- 프로젝트 스펙 CB-D-005, CB-D-006: 댓글은 오래된 순, 방문자도 열람
- 프로젝트 스펙 CB-D-010: 지운 댓글도 보관
- 프로젝트 스펙 CB-D-011: 디자인 시안이 시각의 기준
- 프로젝트 스펙 CB-D-015: 뒤로 가기, 새로고침의 조회수
- 프로젝트 스펙 CB-D-023: 공백만 있는 댓글은 비어 있음
- 프로젝트 스펙 CB-D-024: 운영 로그에는 관리자가 남의 콘텐츠를 지운 것만

## 7. 복잡도 기록

위반 없음.
