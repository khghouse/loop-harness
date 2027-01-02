# 구현 계획: 회원 인증

- 프로젝트 스펙: ../spec.md
- 다루는 시나리오: CB-US-3, CB-US-4(수용 시나리오 4는 CB-US-5에서 검증, CB-D-017)
- 관련 요구사항: CB-FR-027, CB-FR-028, CB-FR-029, CB-FR-030, CB-FR-031, CB-FR-032, CB-FR-033, CB-FR-034, CB-FR-035, CB-FR-036, CB-FR-037(로그인 뒤 돌아가는 장치만)
- 상태: 확정
- 최종 갱신: 2027-01-02

## 1. 요약

방문자가 이메일, 닉네임, 비밀번호로 가입하면 바로 로그인 상태로 목록에 도착합니다. 이메일과 비밀번호로 로그인하면 보던 화면으로 돌아가고, 같은 이메일로 5회 연속 실패하면 10분 동안 로그인할 수 없습니다.
Go 서버가 계약에서 생성한 `POST /members`, `POST /sessions`, `GET /members/me`를 제공합니다. 로그인 상태는 서버 세션과 `HttpOnly` 쿠키로 유지합니다(docs ADR-0003). 가입과 로그인 화면은 브라우저가 같은 출처의 `/api`를 부르고, 머리글은 Server Component가 쿠키를 실어 Go 서버를 부릅니다.

다루지 않는 것:

- CB-US-4 수용 시나리오 4(글쓰기 버튼 → 로그인 → 글 작성 화면): 글쓰기 버튼과 작성 화면이 생기는 CB-US-5 기능에서 검증합니다(CB-D-017). 이 기능은 그 시나리오가 쓸 "로그인 뒤 돌아갈 경로" 장치(3절 "로그인 뒤 돌아가기")를 만듭니다.
- CB-FR-037의 "비로그인 사용자를 로그인 화면으로 보내는" 부분: 글 작성(CB-US-5), 댓글(CB-US-6), 수정(CB-US-7)에서 각 버튼과 함께 만듭니다.
- 로그아웃, 비밀번호 재설정: 범위 밖(CB-D-009).
- 관리자 계정 만들기: 운영 측 절차(프로젝트 스펙 가정).
- 다른 화면의 로그인 여부에 따른 버튼(글쓰기, 수정, 삭제, 댓글 입력): 각 기능에서 만듭니다(CB-D-016).

## 2. 관련 화면

디자인 시안이 시각의 기준이고, 와이어프레임은 구조의 기준입니다(CB-D-011).

| 화면 | 디자인 시안 | 와이어프레임 |
|---|---|---|
| 로그인 | [Login.dc.html](../../../references/design/community-board/Login.dc.html) | [로그인/회원가입](../assets/p07-login-signup.png) |
| 로그인, 이메일이나 비밀번호 오류 | [LoginError.dc.html](../../../references/design/community-board/LoginError.dc.html) | — |
| 로그인, 5회 실패로 10분 제한 | [LoginLocked.dc.html](../../../references/design/community-board/LoginLocked.dc.html) | — |
| 회원가입 | [Signup.dc.html](../../../references/design/community-board/Signup.dc.html) | [로그인/회원가입](../assets/p07-login-signup.png) |
| 회원가입, 형식, 길이, 규칙, 확인 불일치 | [SignupFormat.dc.html](../../../references/design/community-board/SignupFormat.dc.html) | — |
| 회원가입, 이메일, 닉네임 중복 | [SignupDup.dc.html](../../../references/design/community-board/SignupDup.dc.html) | — |
| 머리글, 방문자 | [Main.dc.html](../../../references/design/community-board/Main.dc.html): 머리글의 "로그인", "회원가입" 링크만 다룹니다 | [게시글 목록](../assets/p04-post-list.png) |
| 머리글, 로그인한 회원 | [ListMember.dc.html](../../../references/design/community-board/ListMember.dc.html): 머리글의 "<닉네임> 님"만 다룹니다 | — |

## 3. 기술 맥락

- 언어/버전: Go 1.27, TypeScript 5.9 (Node.js 26)
- 주요 의존성: 게시글 열람과 같습니다(`net/http` ServeMux, pgx, sqlc, goose, oapi-codegen, Next.js 16 App Router, openapi-fetch). 새 런타임 의존성 `golang.org/x/crypto`(Argon2id, docs ADR-0008)
- 저장소: PostgreSQL 18. 기존 `members`에 더해 새 테이블 `sessions`, `login_attempts` ([데이터 모델](data-model.md))
- 테스트: 백엔드 `go test`(테스트 DB), 프론트엔드 Vitest, E2E Playwright(E2E DB)
- 대상 플랫폼: 데스크톱 웹 브라우저
- 프로젝트 유형: 웹 애플리케이션 (`backend/`, `frontend/`)
- 성능 목표: 없음. 프로젝트 스펙에 측정할 수 있는 비기능 요구사항이 없습니다
- 제약: `docs/tech-stack.md`의 기술 제약. 인증 정보는 `HttpOnly` 쿠키로만(브라우저 저장소 금지)
- 규모/범위: API 경로 3개, 화면 2개와 머리글, 테이블 2개

이 기능에서 정한 작은 선택:

- **API 경로:** 가입은 회원을 만드는 `POST /members`, 로그인은 세션을 만드는 `POST /sessions`, 머리글과 화면의 로그인 확인은 `GET /members/me`. 계약은 `../contracts/members.yaml`, `../contracts/sessions.yaml`.
- **오류 본문:** 모든 API가 쓰는 `Error`를 `../contracts/common.yaml`로 옮기고(posts.yaml도 참조로 바꿈), 선택 필드 `fields`(가입 입력창별 오류), `remainingAttempts`, `lockedUntil`(로그인)을 더합니다. API의 오류 JSON은 여전히 하나입니다(`docs/architecture.md`). 화면에 보이는 문구는 API가 주지 않고 화면이 `field`와 `reason`으로 고릅니다.
- **가입 검사 순서:** 입력값 규칙(data-model.md Member, "입력값 규칙")을 모두 검사해 틀린 입력창을 한 번에 400 `fields`로 줍니다(`SignupFormat.dc.html`이 네 칸의 오류를 함께 보입니다). 입력값이 모두 맞을 때만 이메일과 닉네임 중복을 함께 확인해 409 `fields`로 줍니다(`SignupDup.dc.html`이 두 칸을 함께 보입니다). 동시에 같은 값으로 가입하면 DB 고유 제약이 막고, 그 경우도 409로 줍니다.
- **화면의 검사:** 가입 화면은 브라우저 기본 검사를 끄고(`noValidate`) 서버의 `fields`로 오류를 보입니다. 같은 규칙을 화면에 두 번 쓰지 않기 위해서입니다. 로그인 화면의 이메일과 비밀번호 칸은 `required`이고 브라우저 기본 안내를 씁니다(빈 칸 문구는 시안에 없습니다).
- **입력창 오류 표시:** 오류가 있는 입력창 바로 아래에 아이콘과 문구를 보이고, 입력창에 `aria-invalid="true"`와 오류 문구를 가리키는 `aria-describedby`를 답니다(시안). 오류가 없는 닉네임과 비밀번호 칸은 시안의 안내 문구를 보입니다.
- **예상하지 못한 응답:** 가입, 로그인 폼이 403을 받으면(다른 탭에서 이미 로그인함) 목록(`/`)으로 가고 머리글을 새로 그립니다. 5xx와 네트워크 오류는 프로젝트 스펙과 시안에 화면 정의가 없어 이 기능 범위 밖입니다. 폼은 그대로 두고 새 문구를 만들지 않습니다(게시글 열람의 서버 중지 화면과 같은 판단). 백엔드가 내려간 채 화면을 열어 머리글의 로그인 확인이 실패하는 경우도 같습니다. Next.js 기본 오류 화면을 그대로 둡니다.
- **가입 성공:** 201과 세션 쿠키를 받으면 목록(`/`)으로 갑니다. 로그인 화면에서 넘어왔어도 목록입니다(프로젝트 스펙 엣지 케이스).
- **로그인 실패와 잠금:** 이메일 단위로 셉니다(data-model.md LoginAttempt). 가입되지 않은 이메일도 같은 방식으로 세고 같은 응답을 줍니다. 틀리면 401과 남은 횟수, 5번째로 틀리거나 잠긴 동안 시도하면 429와 잠금 해제 시각입니다. 어느 쪽이 틀렸는지 밝히지 않습니다(시안 메모).
- **로그인 잠금 화면:** `LoginLocked.dc.html`대로 잠금 안내, 해제 시각(`HH:mm`, Asia/Seoul), "남은 시간 M분 S초"를 1초마다 줄여 보이고, 로그인 버튼을 비활성으로 둡니다. 남은 시간이 0이 되면 안내를 지우고 버튼을 다시 켭니다. 이메일 칸을 바꾸면 잠금 안내와 비활성도 지웁니다(잠금은 이메일 단위입니다). 잠금 안내는 제출 응답으로만 보입니다. 새로고침하거나 화면을 다시 열면 안내 없이 기본 로그인 화면이고, 다시 제출하면 서버가 429로 잠금 안내를 다시 보이게 합니다.
- **화면을 떠날 때:** 로그인, 가입 화면을 떠나면 입력한 값과 오류, 잠금 안내를 모두 지웁니다. 뒤로 가기나 링크로 다시 열면 빈 기본 화면입니다. Next.js가 떠난 화면을 상태째 숨겨 두어 비밀번호가 남기 때문입니다(사용자 결정, 2026-12-31).
- **응답을 기다리다 떠날 때:** 응답을 기다리다 화면을 떠나면, 요청은 그대로 처리되고 늦게 온 응답은 보고 있는 화면을 옮기거나 오류를 보이지 않습니다(사용자 결정, 2026-12-31).
- **세션:** 가입이나 로그인에 성공하면 새 세션을 만듭니다(data-model.md Session). 쿠키는 `__Host-session`, `Path=/`, `Max-Age=86400`, `Secure`, `HttpOnly`, `SameSite=Lax`(docs ADR-0003, docs ADR-0009). 쿠키는 계약의 `Set-Cookie` 응답 헤더로 줍니다.
- **로그인한 회원의 가입, 로그인:** 프로젝트 스펙 3절에서 회원은 가입과 로그인이 금지입니다. 화면은 `/login`, `/signup`에서 유효한 세션이면 목록(`/`)으로 보냅니다. 이 확인은 렌더링 전에 Next.js proxy(`frontend/proxy.ts`)가 세션 쿠키가 있는 요청에만 `GET /members/me`를 불러 HTTP 리다이렉트로 합니다. 페이지의 `redirect()`는 스트리밍이 시작된 뒤라 클라이언트 이동이 되어 머리글이 빈 채로 남았기 때문입니다(구현 [이슈] 2026-12-10). 페이지에서는 다시 확인하지 않습니다. API는 유효한 세션 쿠키가 실린 `POST /members`, `POST /sessions`에 403을 줍니다.
- **CSRF:** `GET`, `HEAD`, `OPTIONS`가 아닌 모든 요청은 `Origin` 헤더가 앱 출처와 같을 때만 받습니다. 없거나 다르면 403(docs ADR-0003의 "상태를 바꾸는 요청"). 다음 기능의 수정, 삭제 요청도 따로 신경 쓰지 않게 하기 위해서입니다. 앱 출처는 새 환경 변수 `APP_ORIGIN`(기본 `http://localhost:3000`)입니다. `GET`은 확인하지 않습니다. 링크로 들어올 때 브라우저가 `Origin`을 보내지 않아 정상 열람이 막히기 때문입니다. `GET /posts/{postId}`의 조회수 증가는 열람에 따르는 부수 효과로 보고 대상에서 뺍니다(사용자 확인, 2026-12-09).
- **로그인 뒤 돌아가기:** 로그인 화면은 `/login?next=<경로>`로 엽니다. 머리글의 "로그인" 링크는 지금 화면의 경로와 쿼리를 `next`에 담습니다(로그인, 가입 화면에서는 담지 않습니다). 로그인에 성공하면 `next`로, `next`가 없거나 안전하지 않으면 목록(`/`)으로 갑니다. 안전한 `next`는 `/`로 시작하고, 제어 문자(탭, 줄바꿈 등)와 `\`가 없으며, 앱 출처를 기준으로 해석한 URL(`new URL(next, 앱 출처)`)의 출처가 앱 출처와 같고, 경로가 `/login`이나 `/signup`이 아닌 것입니다. 다른 사이트로 보내지 않기 위해서입니다(URL 해석은 탭과 줄바꿈을 지워 `/<탭>/evil.com`이 `//evil.com`이 됩니다). CB-US-5는 글쓰기 버튼에서 이 장치로 `/login?next=<작성 화면 경로>`를 씁니다(CB-D-017).
- **상세로 돌아갈 때의 조회수:** 로그인 뒤 상세로 돌아가는 것은 새 진입이라 조회수가 1 오릅니다. 뒤로 가기만 진입이 아닙니다(CB-D-015).
- **머리글:** 루트 레이아웃의 머리글 오른쪽에 방문자는 "로그인"과 "회원가입" 링크(`Main.dc.html`), 로그인한 회원은 "<닉네임> 님"(`ListMember.dc.html`)을 보입니다. 서버에서 요청의 쿠키를 실어 `GET /members/me`를 부릅니다. 가입이나 로그인 뒤 화면을 옮길 때 머리글도 새로 그립니다.
- **이메일과 닉네임 정규화:** 이메일은 앞뒤 공백을 지우고 소문자로 바꿉니다. 대소문자만 다른 이메일은 같은 이메일입니다(CB-D-019). 닉네임은 앞뒤 공백만 지우고 대소문자를 구분합니다("중복"을 글자 그대로 읽음). 이메일 형식은 시안 `SignupFormat.dc.html`이 `minji.park@example`을 틀린 예로 보이는 것을 따릅니다. 최대 길이는 100자입니다(CB-D-020). 값은 data-model.md Member.
- **비밀번호 최대 길이:** 두지 않습니다. Argon2id는 입력 길이와 거의 관계없이 비용이 같습니다.
- **시안 화면과 토큰이 다를 때:** 화면 파일이 지정하지 않아 생긴 브라우저 기본값이나 물려받은 값은 토큰과 다른 화면을 따릅니다(CB-D-021). 카드 하단 링크("회원가입", "로그인", "로그인하러 가기")는 밑줄이 없고, 제목 줄 높이는 1.4입니다.
- **시안의 "제안" 문구:** 로그인과 회원가입 시안의 제안 문구를 모두 채택합니다(사용자 결정, 2026-12-09). 문구는 시안 파일의 것을 그대로 씁니다. 아래 N, HH:mm, M, S만 바뀝니다.
  - 로그인 오류(`LoginError.dc.html`): "이메일 또는 비밀번호가 올바르지 않아요. 5회 연속으로 틀리면 10분 동안 로그인할 수 없어요. (남은 횟수 N회)"
  - 로그인 잠금(`LoginLocked.dc.html`): "로그인이 잠시 제한되었어요", "비밀번호를 5회 연속으로 틀려 10분 동안 로그인할 수 없어요. HH:mm 이후에 다시 시도해 주세요.", "남은 시간 M분 S초"
  - 가입 안내(`Signup.dc.html`): 닉네임 "2~12자로 입력해 주세요.", 비밀번호 "영문과 숫자를 섞어 8자 이상 입력해 주세요."
  - 가입 오류(`SignupFormat.dc.html`, `SignupDup.dc.html`): 이메일 형식 "올바른 이메일 형식이 아니에요. 예: name@example.com", 닉네임 길이 "닉네임은 2~12자로 입력해 주세요.", 비밀번호 규칙 "영문과 숫자를 모두 넣어 8자 이상으로 만들어 주세요.", 확인 불일치 "비밀번호가 일치하지 않아요. 다시 확인해 주세요.", 이메일 중복 "이미 가입된 이메일이에요. 가입한 적이 있다면 로그인해 주세요."와 "로그인하러 가기"(`/login`) 링크, 닉네임 중복 "이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요."
- **API 호출 위치:** 가입과 로그인은 Client Component의 폼이 브라우저용 openapi-fetch 클라이언트로 같은 출처의 `/api`를 부릅니다(쿠키를 브라우저가 받아야 합니다). 머리글의 로그인 확인은 Server Component가, `/login`, `/signup`의 로그인 확인은 proxy가 서버용 클라이언트로 부르고, 요청의 `Cookie` 헤더를 그대로 넘깁니다.
- **인증 코드의 위치:** 입력값 검사, 비밀번호 해시와 확인, 세션 ID 만들기는 핸들러 하나를 넘어 쓰이므로 `backend/internal/auth` 패키지에 둡니다(`backend/AGENTS.md` 패키지 역할). 이 패키지의 테스트는 DB를 쓰지 않습니다. DB를 쓰는 테스트는 `internal/server`에만 둡니다.

## 4. 규칙 점검

| 규칙 | 설계 전 | 설계 후 |
|---|---|---|
| AGENTS.md 생성 코드는 고치지 않고 원본(계약, SQL)을 고쳐 다시 생성 | 통과 | 통과. 계약 3개와 SQL을 쓰고 생성 |
| AGENTS.md 완료 판정은 `scripts/check.sh` exit code | 통과 | 통과. quickstart 자동 검증이 이 명령 |
| docs ADR-0001 표준 ServeMux, Next.js App Router | 통과 | 통과. Origin 확인은 표준 `http.Handler` 미들웨어 |
| docs ADR-0002 PostgreSQL, sqlc, goose | 통과 | 통과. 새 테이블은 goose 마이그레이션, 쿼리는 sqlc |
| docs ADR-0003 서버 세션과 쿠키, Origin 확인, `/api` 전달 | 통과 | 통과. 세션 테이블, `__Host-` 쿠키 속성 그대로, POST에 Origin 확인 |
| docs ADR-0004 계약 먼저, 양쪽 코드 생성 | 통과 | 통과. `common.yaml`, `members.yaml`, `sessions.yaml`을 먼저 쓰고 생성(PM이 scratchpad에서 oapi-codegen 2.9, openapi-typescript 7.13으로 생성해 컴파일 확인) |
| docs ADR-0005 실제 PostgreSQL 테스트 | 통과 | 통과. 목 없음 |
| docs ADR-0006 runtime 모듈은 생성 코드만 | 통과 | 통과 |
| docs ADR-0007 sqlc 전용은 애플리케이션 코드만 | 통과 | 통과. 테스트 도우미만 SQL 직접 실행 |
| docs ADR-0008 Argon2id, `golang.org/x/crypto` | 해당 없음(이 기능에서 정함) | 통과. `internal/auth`만 import |
| docs ADR-0009 세션 24시간 절대 만료 | 해당 없음(이 기능에서 정함) | 통과. Session.expiresAt, 쿠키 `Max-Age` |
| docs/tech-stack.md 표에 없는 런타임 의존성 금지 | 위반(해시 라이브러리 없음) | 통과. ADR-0008을 쓰고 표에 더합니다(T027) |
| docs/tech-stack.md 인증 정보는 `HttpOnly` 쿠키로만 | 통과 | 통과. 화면은 세션 ID를 읽거나 저장하지 않습니다 |
| harness ADR-0006, ADR-0009 기능 폴더, 계약 위치 | 통과 | 통과. 계약은 `../contracts/` |
| harness ADR-0014, `backend/AGENTS.md`, `frontend/AGENTS.md` | 통과 | 통과. 서비스 계층 없음, 도메인 로직은 `internal/auth`, 리소스마다 `members.go`, `sessions.go`, Client Component는 폼만 |
| harness ADR-0015, `docs/architecture.md` 불변 조건 | 통과 | 통과. 오류 JSON 하나 유지, 시간 UTC, 새 환경 변수는 문서 표에 더합니다(T027) |
| CB-D-011 디자인 시안이 시각의 기준 | 통과 | 통과. 2절 표의 시안 파일 |
| CB-D-017, CB-D-018, CB-D-019, CB-D-020 | 통과 | 통과. 1절, data-model.md "입력값 규칙", Member.email |

## 5. 구조

### API 계약

| 계약 파일 | 메서드 | 경로 | 시나리오 |
|---|---|---|---|
| ../contracts/members.yaml | POST | /members | CB-US-3 |
| ../contracts/members.yaml | GET | /members/me | CB-US-3, CB-US-4 |
| ../contracts/sessions.yaml | POST | /sessions | CB-US-4 |
| ../contracts/common.yaml | — | `Error`(posts.yaml에서 옮기고 필드 추가), `FieldError`, `Me`, 세션 쿠키 파라미터와 응답 헤더 | CB-US-3, CB-US-4 |
| ../contracts/posts.yaml | — | `Error` 정의를 지우고 `common.yaml` 참조로 바꿈. 경로 변화 없음 | — |
| ../contracts/openapi.yaml | — | 위 세 경로를 `$ref`로 등록 | CB-US-3, CB-US-4 |

### 이 기능의 문서

```
docs/specs/community-board/member-auth/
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
  common.yaml, members.yaml, sessions.yaml   # 새 파일
  posts.yaml, openapi.yaml                   # Error 참조, 경로 등록
backend/
  db/migrations/00002_create_sessions_login_attempts.sql
  db/queries/members.sql, sessions.sql, login_attempts.sql
  internal/db/                               # sqlc 생성 코드
  internal/api/generate.go                   # common, members, sessions 생성 줄
  internal/api/common.cfg.yaml               # 새 파일, 경로 없는 파일의 모델 생성(skip-prune)
  internal/api/models.cfg.yaml, server.cfg.yaml  # import-mapping
  internal/api/*.gen.go
  internal/auth/auth.go, auth_test.go        # 입력값 검사, Argon2id, 세션 ID
  internal/server/server.go                  # Origin 확인 미들웨어, 세션 조회
  internal/server/members.go, members_test.go
  internal/server/sessions.go, sessions_test.go
  internal/testdb/testdb.go                  # 새 테이블 비우기, 회원과 세션 넣기
  cmd/server/main.go                         # APP_ORIGIN
  go.mod, go.sum                             # golang.org/x/crypto
frontend/
  lib/api/schema.gen.ts
  lib/api/client.ts                          # 서버용(쿠키 전달), 브라우저용(/api)
  lib/next-path.ts, next-path.test.ts        # 로그인 뒤 돌아갈 경로 검사
  lib/format.ts, format.test.ts              # HH:mm, 남은 시간
  app/layout.tsx                             # 머리글 오른쪽
  app/header-account.tsx                     # 로그인 여부에 따른 머리글 오른쪽
  proxy.ts                                   # 로그인한 회원의 /login, /signup을 렌더링 전에 / 로
  app/login/page.tsx, login-form.tsx
  app/signup/page.tsx, signup-form.tsx
  e2e/db.ts                                  # 새 테이블 비우기, 회원 넣기
  e2e/signup.spec.ts, e2e/login.spec.ts
docs/tech-stack.md                           # golang.org/x/crypto
docs/architecture.md                         # APP_ORIGIN
frontend/playwright.config.ts                # E2E Go 서버의 APP_ORIGIN(http://localhost:13000)
```

## 6. 관련 결정

- [docs ADR-0003 인증](../../../decisions/0003-authentication.md)
- [docs ADR-0008 비밀번호 해시](../../../decisions/0008-password-hashing.md): 이 기능에서 새로 씁니다
- [docs ADR-0009 세션 만료](../../../decisions/0009-session-lifetime.md): 이 기능에서 새로 씁니다
- [docs ADR-0004 API 계약](../../../decisions/0004-api-contract.md), [docs ADR-0007 sqlc 전용 규칙의 범위](../../../decisions/0007-sqlc-only-rule-scope.md)
- 프로젝트 스펙 CB-D-011: 디자인 시안이 시각의 기준
- 프로젝트 스펙 CB-D-017: 로그인 시나리오 4의 검증은 CB-US-5에서
- 프로젝트 스펙 CB-D-018: 비밀번호 "영문과 숫자 조합"의 뜻
- 프로젝트 스펙 CB-D-019: 이메일은 대소문자를 구분하지 않음
- 프로젝트 스펙 CB-D-020: 이메일 100자 제한

## 7. 복잡도 기록

위반 없음.
