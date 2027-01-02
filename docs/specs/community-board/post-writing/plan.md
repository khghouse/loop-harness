# 구현 계획: 게시글 작성

- 프로젝트 스펙: ../spec.md
- 다루는 시나리오: CB-US-5, CB-US-4 수용 시나리오 4(CB-D-017)
- 관련 요구사항: CB-FR-004, CB-FR-012, CB-FR-013, CB-FR-014, CB-FR-015, CB-FR-016, CB-FR-037(글 작성 부분)
- 상태: 확정
- 최종 갱신: 2027-01-02

## 1. 요약

로그인한 회원이 목록의 글쓰기 버튼으로 작성 화면(`/posts/new`)에 들어가 제목과 내용을 입력해 등록하면, 새 게시글의 상세 화면으로 이동합니다. 입력창 아래에 글자 수가 실시간으로 보이고, 최대 글자 수를 넘겨 입력할 수 없으며, 비어 있으면 안내와 함께 등록되지 않습니다. 방문자가 글쓰기를 누르면 로그인 화면으로 가고, 로그인하면 작성 화면으로 돌아옵니다.
Go 서버가 계약에서 생성한 `POST /posts`를 제공하고, 세션 쿠키로 작성자를 정합니다(docs ADR-0003). 작성 화면의 폼은 브라우저가 같은 출처의 `/api`를 부르고, 방문자 차단은 렌더링 전에 Next.js proxy(`frontend/proxy.ts`)가 합니다.

다루지 않는 것:

- 게시글 수정(CB-US-7): 같은 시안(`WriteEdit.dc.html`)을 쓰지만 별도 기능입니다. 이 기능의 폼과 검사를 수정 기능이 다시 쓸 수 있으나, 미리 일반화하지 않습니다.
- 첨부파일: 범위 밖(프로젝트 스펙 2절 제외).
- 목록의 검색, 정렬: 각 기능에서 시안 위치에 더합니다(CB-D-016). 이 기능은 글쓰기 버튼만 더합니다.
- CB-FR-037의 댓글 작성, 글 수정 부분: CB-US-6, CB-US-7에서 각 버튼과 함께 만듭니다.

## 2. 관련 화면

디자인 시안이 시각의 기준이고, 와이어프레임은 구조의 기준입니다(CB-D-011).

| 화면 | 디자인 시안 | 와이어프레임 |
|---|---|---|
| 글 작성 | [WriteEmpty.dc.html](../../../references/design/community-board/WriteEmpty.dc.html) | [글 작성](../assets/p06-post-form.png) |
| 글 작성, 빈 항목 등록 | [WriteError.dc.html](../../../references/design/community-board/WriteError.dc.html) | — |
| 글 작성, 최대 글자 수 | [WriteMax.dc.html](../../../references/design/community-board/WriteMax.dc.html) | — |
| 목록의 글쓰기 버튼, 방문자 | [Main.dc.html](../../../references/design/community-board/Main.dc.html): 정렬 줄 오른쪽의 "글쓰기" 버튼만 다룹니다 | [게시글 목록](../assets/p04-post-list.png) |
| 목록의 글쓰기 버튼, 회원 | [ListMember.dc.html](../../../references/design/community-board/ListMember.dc.html): "글쓰기" 버튼만 다룹니다. 게시글 없음, 없는 페이지 화면(`ListNoPosts.dc.html`, `ListOutOfRange.dc.html`)에도 같은 자리에 있습니다 | — |

## 3. 기술 맥락

- 언어/버전: Go 1.27, TypeScript 5.9 (Node.js 26)
- 주요 의존성: 회원 인증과 같습니다(`net/http` ServeMux, pgx, sqlc, goose, oapi-codegen, Next.js 16 App Router, openapi-fetch). 새 의존성 없음
- 저장소: PostgreSQL 18. 기존 `posts` 테이블을 그대로 씁니다. 새 마이그레이션 없음 ([데이터 모델](data-model.md))
- 테스트: 백엔드 `go test`(테스트 DB), 프론트엔드 Vitest, E2E Playwright(E2E DB)
- 대상 플랫폼: 데스크톱 웹 브라우저
- 프로젝트 유형: 웹 애플리케이션 (`backend/`, `frontend/`)
- 성능 목표: 없음. 프로젝트 스펙에 측정할 수 있는 비기능 요구사항이 없습니다
- 제약: `docs/tech-stack.md`의 기술 제약. 인증 정보는 `HttpOnly` 쿠키로만(브라우저 저장소 금지)
- 규모/범위: API 경로 1개, 화면 1개와 목록의 버튼 1개

이 기능에서 정한 작은 선택:

- **API 경로:** 게시글을 만드는 `POST /posts`. 계약은 `../contracts/posts.yaml`. 201이면 새 게시글의 `id`만 줍니다. 화면은 그 `id`로 상세에 갑니다.
- **응답:** 로그인하지 않았으면(세션 쿠키가 없거나, 없는 세션이거나, 만료) 401. 제목이나 내용이 규칙(data-model.md Post.title, Post.body)에 맞지 않으면 400과 `fields`. 틀린 칸을 한 번에 모두 담습니다(`WriteError.dc.html`이 두 칸의 오류를 함께 보입니다). `Origin`이 맞지 않으면 403(회원 인증의 CSRF 미들웨어). 올바른 JSON 요청이면 로그인 확인을 입력값 검사보다 먼저 합니다. JSON으로 읽을 수 없는 본문은 생성된 핸들러가 로그인 확인 전에 400(`fields` 없음)으로 거절합니다.
- **오류 본문:** `../contracts/common.yaml`의 `FieldError.field`에 `title`, `body`를 더합니다. `reason`은 비었거나 길거나 널 문자가 있으면 모두 `invalid`입니다. 화면의 문구는 API가 주지 않고 화면이 `field`로 고릅니다(회원 인증과 같습니다).
- **검사의 위치:** 비어 있는지와 길이, 널 문자는 서버가 판정하고, 화면은 서버의 `fields`로 오류를 보입니다. 같은 규칙을 화면에 두 번 쓰지 않기 위해서입니다(회원 인증 "화면의 검사"와 같은 판단). 화면이 미리 막는 것은 최대 글자 수를 넘는 입력("글자 수")과 널 문자뿐입니다.
- **공백만 있는 값:** 제목이나 내용에 공백만 있으면 비어 있는 것으로 봅니다(CB-D-022). 제목은 앞뒤 공백을 지워 저장하고, 내용은 입력한 그대로 저장합니다. 값은 data-model.md Post.title, Post.body.
- **글자 수:** 글자 수는 서버, DB(`char_length`), 화면 모두 유니코드 코드 포인트로 셉니다. 브라우저의 `maxlength`와 JavaScript의 `length`는 UTF-16 단위라 이모지 하나를 2자로 세므로 쓰지 않습니다. 화면은 입력이 바뀔 때마다 코드 포인트로 세어 최대 글자 수까지만 남기고 나머지를 잘라 냅니다. 붙여 넣은 긴 글도 같습니다. 제목은 앞뒤 공백을 지우기 전의 입력값을 셉니다. 서버는 지운 뒤의 값을 검사하므로, 화면이 허용한 입력은 길이로 거절되지 않습니다.
- **글자 수 표시:** 제목과 내용 입력창 오른쪽 아래에 "N / 50", "N / 5,000"을 보입니다. 숫자는 천 단위 쉼표(`ko-KR`)입니다. 최대 글자 수에 이르면 숫자 색을 주의 색으로 바꾸고, 왼쪽 아래에 최대치 안내를 보입니다(`WriteMax.dc.html`). 입력창의 `aria-describedby`는 시안 값 그대로입니다. 오류가 없으면 `t-count t-max`(내용은 `c-count c-max`, `WriteEmpty.dc.html`, `WriteMax.dc.html`), 오류가 있으면 `t-count t-err`(`c-count c-err`, `WriteError.dc.html`)입니다. 최대치 안내가 보이지 않을 때도 `t-max`를 그대로 둡니다. 없는 id는 보조 기술이 건너뛰므로, 시안의 `aria-*`를 바꾸지 않습니다(`frontend/AGENTS.md`).
- **빈 항목 오류 표시:** 400을 받으면 폼 맨 위에 `role="alert"` 안내를, 틀린 칸 아래에 아이콘과 문구를 보이고, 그 칸에 `aria-invalid="true"`를 달고 `aria-describedby`를 오류 문구로 바꿉니다("글자 수 표시"). 첫 번째 틀린 칸(제목, 내용 순)에 포커스를 옮깁니다(`WriteError.dc.html`, 캔버스 메모 "첫 오류 칸에 포커스"). 오류 표시는 다음 등록 때까지 그대로 둡니다(회원가입 폼과 같습니다).
- **등록 중:** 요청이 끝날 때까지 등록 버튼을 비활성으로 둡니다. 두 번 눌러 같은 글이 두 번 등록되지 않게 하기 위해서입니다.
- **등록 성공:** 201을 받으면 기록을 바꿔(replace) `/posts/{id}`로 갑니다. 상세에서 뒤로 가기를 하면 작성 화면이 아니라 목록으로 갑니다. 상세 API는 한 번만 불러야 하므로 이동 뒤 화면을 새로 고치지 않습니다(머리글은 바뀌지 않습니다). 상세 진입이라 조회수는 1이 됩니다(CB-FR-010). 새로 고치지 않는 것은 상세 화면입니다. 등록 뒤 목록에 가면(뒤로 가기, 머리글 링크 포함) 새 글이 맨 위에 보여야 합니다(CB-US-5 수용 시나리오 1). 이전 목록 화면을 보존된 상태로 다시 보이지 않게 하는 방법은 구현이 정하되, 상세 API를 두 번 부르지 않아야 합니다(QA 1회차 QC-003, PM 결정 2026-12-14).
- **취소:** "취소"는 목록(`/`)으로 가는 링크입니다(시안). 아무것도 저장하지 않으며, 확인 팝업은 두지 않습니다(프로젝트 스펙과 시안에 없습니다). 뒤로 가기나 다른 화면으로 가도 저장하지 않습니다. 작성 중인 내용을 브라우저 저장소에 두지 않습니다(CB-FR-016).
- **글쓰기 버튼:** 목록 표 위 오른쪽에 "글쓰기" 버튼(링크)을 둡니다. 시안의 정렬 줄 오른쪽 자리입니다. 정렬은 아직 없으므로 버튼만 오른쪽에 둡니다(CB-D-016). 게시글 있음, 게시글 없음, 없는 페이지 화면 모두에 보입니다. 방문자와 회원 모두 `/posts/new`로 갑니다. 방문자는 아래 "방문자 차단"이 로그인 화면으로 보내므로 시안(`Main.dc.html`의 로그인 화면 링크)과 결과가 같습니다. 목록이 로그인 여부를 따로 확인하지 않아도 되기 때문입니다.
- **방문자 차단:** `/posts/new`는 렌더링 전에 proxy가 확인합니다. 세션 쿠키가 없으면 API를 부르지 않고 바로, 있으면 `GET /members/me`를 불러 401일 때 `/login?next=%2Fposts%2Fnew`로 HTTP 리다이렉트합니다. 그 밖의 응답(200, 5xx)과 연결 실패에서는 작성 화면을 그립니다. 백엔드 오류의 화면 정의가 없고, 등록할 때 다시 확인되기 때문입니다("예상하지 못한 응답"). 여기서 "그린다"는 proxy가 로그인 화면으로 보내지 않는다는 뜻입니다. 백엔드에 연결하지 못할 때 공통 머리글(`getMe`)이 내는 서버 오류 화면은 회원 인증에서 정한 기존 동작이라 이 기능에서 바꾸지 않습니다(QA 1회차 QC-018, PM 결정 2026-12-14). 페이지의 `redirect()`를 쓰지 않는 이유는 회원 인증과 같습니다(스트리밍이 시작된 뒤라 머리글이 빈 채로 남습니다). 기존 `/login`, `/signup` 확인은 그대로 둡니다.
- **로그인 뒤 돌아가기:** 로그인 화면은 회원 인증의 `next` 장치로 `/posts/new`에 돌아옵니다(CB-D-017, CB-US-4 수용 시나리오 4). `safeNextPath`는 바꾸지 않습니다.
- **작성 중 세션 만료:** 등록에 401을 받으면 `/login?next=%2Fposts%2Fnew`로 갑니다(CB-FR-037). 로그인하면 빈 작성 화면으로 돌아오고, 작성 중인 내용은 남지 않습니다. "하던 작업"을 작성 화면으로 봅니다(사용자 결정, 2026-12-14). 브라우저 저장소에 두지 않고, 세션은 24시간이라(docs ADR-0009) 드문 경우입니다.
- **예상하지 못한 응답:** 403, 5xx, 네트워크 오류는 화면 정의가 없어 폼과 입력을 그대로 두고 등록 버튼을 다시 켭니다. 새 문구를 만들지 않습니다(회원 인증과 같은 판단).
- **응답을 기다리다 떠날 때:** 응답을 기다리다 화면을 떠나면, 요청은 그대로 처리되고 늦게 온 응답은 보고 있는 화면을 옮기거나 오류를 보이지 않습니다(사용자 결정, 2026-12-31).
- **관리자:** 관리자도 회원과 같이 글을 씁니다(CB-D-004). 역할을 따로 확인하지 않습니다.
- **문서 제목:** 작성 화면의 `<title>`은 "글 작성"입니다(회원가입 화면처럼 화면 이름).
- **시안의 "제안" 문구:** 글 작성 시안의 제안을 모두 채택합니다(사용자 결정, 2026-12-14). 문구는 시안 파일의 것을 그대로 씁니다.
  - 빈 항목 안내(`WriteError.dc.html`): 폼 위 "입력하지 않은 항목이 있어요. 표시된 항목을 확인해 주세요.", 제목 칸 "제목을 입력해 주세요.", 내용 칸 "내용을 입력해 주세요."
  - 최대치 안내(`WriteMax.dc.html`): 제목 칸 "제목은 50자까지 입력할 수 있어요.", 내용 칸 "내용은 5,000자까지 입력할 수 있어요. 더 이상 입력되지 않아요."
  - 제목 칸의 글자 수 "N / 50"(캔버스 메모 "제목에도 0 / 50 글자 수를 더했습니다"). 기획서는 내용 글자 수만 정합니다(CB-FR-014).
- **API 호출 위치:** 등록은 Client Component의 폼이 브라우저용 클라이언트(`browserApi`)로 같은 출처의 `/api`를 부릅니다. 세션 쿠키는 브라우저가 싣습니다. `page.tsx`는 데이터를 가져오지 않습니다.
- **검사 코드의 위치:** 제목과 내용 검사는 `POST /posts` 핸들러 하나만 쓰므로 `internal/server/posts.go`에 둡니다(`backend/AGENTS.md` 패키지 역할). 수정 기능이 같은 검사를 쓰게 되면 그때 옮깁니다.

## 4. 규칙 점검

| 규칙 | 설계 전 | 설계 후 |
|---|---|---|
| AGENTS.md 생성 코드는 고치지 않고 원본(계약, SQL)을 고쳐 다시 생성 | 통과 | 통과. `posts.yaml`, `common.yaml`, `posts.sql`을 고치고 생성 |
| AGENTS.md 완료 판정은 `scripts/check.sh` exit code | 통과 | 통과. quickstart 자동 검증이 이 명령 |
| docs ADR-0001 표준 ServeMux, Next.js App Router | 통과 | 통과 |
| docs ADR-0002 PostgreSQL, sqlc, goose | 통과 | 통과. 새 쿼리는 sqlc, 마이그레이션 없음 |
| docs ADR-0003 서버 세션과 쿠키, Origin 확인, `/api` 전달 | 통과 | 통과. 작성자는 세션으로 정하고, `POST`는 기존 Origin 미들웨어를 거칩니다 |
| docs ADR-0004 계약 먼저, 양쪽 코드 생성 | 통과 | 통과. 계약을 먼저 고치고 생성(T001) |
| docs ADR-0005 실제 PostgreSQL 테스트 | 통과 | 통과. 목 없음 |
| docs ADR-0006 runtime 모듈은 생성 코드만 | 통과 | 통과 |
| docs ADR-0007 sqlc 전용은 애플리케이션 코드만 | 통과 | 통과. 테스트 도우미만 SQL 직접 실행 |
| docs ADR-0009 세션 24시간 절대 만료 | 통과 | 통과. 만료된 세션은 401(3절 "작성 중 세션 만료") |
| docs/tech-stack.md 표에 없는 런타임 의존성 금지 | 통과 | 통과. 새 의존성 없음 |
| docs/tech-stack.md 인증 정보는 `HttpOnly` 쿠키로만 | 통과 | 통과. 화면은 세션 ID를 다루지 않고, 작성 중인 내용도 브라우저 저장소에 두지 않습니다 |
| harness ADR-0006, ADR-0009 기능 폴더, 계약 위치 | 통과 | 통과. 계약은 `../contracts/` |
| harness ADR-0014, `backend/AGENTS.md`, `frontend/AGENTS.md` | 통과 | 통과. 서비스 계층 없음, 검사는 `posts.go`, Client Component는 폼만, `page.tsx`는 데이터를 가져오지 않음 |
| harness ADR-0015, `docs/architecture.md` 불변 조건 | 통과 | 통과. 오류 JSON 하나 유지, 새 환경 변수 없음 |
| CB-D-011 디자인 시안이 시각의 기준, 제안 문구 채택 기록 | 통과 | 통과. 2절 표의 시안 파일, 3절 "시안의 제안 문구" |
| CB-D-016 미구현 기능의 자리 | 통과 | 통과. 글쓰기 버튼만 더하고 정렬 자리는 비우지 않습니다 |
| CB-D-017, CB-D-022 | 통과 | 통과. 3절 "로그인 뒤 돌아가기", "공백만 있는 값", data-model.md Post |

## 5. 구조

### API 계약

| 계약 파일 | 메서드 | 경로 | 시나리오 |
|---|---|---|---|
| ../contracts/posts.yaml | POST | /posts | CB-US-5 |
| ../contracts/common.yaml | — | `FieldError.field`에 `title`, `body` 추가, `Error.fields` 설명 갱신 | CB-US-5 |
| ../contracts/openapi.yaml | — | 바뀌지 않습니다. `/posts`는 이미 `$ref`로 등록되어 있어 `post`가 함께 들어옵니다 | — |

### 이 기능의 문서

```
docs/specs/community-board/post-writing/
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
  posts.yaml, common.yaml                    # POST /posts, FieldError.field
backend/
  db/queries/posts.sql                       # CreatePost
  internal/db/                               # sqlc 생성 코드
  internal/api/*.gen.go                      # 생성 코드
  internal/server/posts.go, posts_test.go    # CreatePost 핸들러와 검사
frontend/
  lib/api/schema.gen.ts
  lib/char-count.ts, char-count.test.ts      # 코드 포인트 글자 수와 자르기
  proxy.ts                                   # /posts/new 방문자 차단
  app/page.tsx                               # 글쓰기 버튼
  app/posts/new/page.tsx, post-form.tsx      # 작성 화면
  e2e/auth.ts                                # 로그인 화면으로 로그인하는 도우미
  e2e/db.ts                                  # 게시글 수 읽기, 세션 지우기(필요하면)
  e2e/login.spec.ts                          # auth.ts의 도우미를 쓰도록(선택)
  e2e/post-write.spec.ts
```

## 6. 관련 결정

- [docs ADR-0003 인증](../../../decisions/0003-authentication.md)
- [docs ADR-0004 API 계약](../../../decisions/0004-api-contract.md), [docs ADR-0007 sqlc 전용 규칙의 범위](../../../decisions/0007-sqlc-only-rule-scope.md)
- [docs ADR-0009 세션 만료](../../../decisions/0009-session-lifetime.md)
- 프로젝트 스펙 CB-D-001: 제목 최대 50자
- 프로젝트 스펙 CB-D-004: 관리자는 회원 권한을 모두 가짐
- 프로젝트 스펙 CB-D-011, CB-D-016: 디자인 시안이 시각의 기준, 미구현 기능의 자리
- 프로젝트 스펙 CB-D-017: 로그인 시나리오 4의 검증은 이 기능에서
- 프로젝트 스펙 CB-D-022: 공백만 있는 제목과 내용은 비어 있음

## 7. 복잡도 기록

위반 없음.
