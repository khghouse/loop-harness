# 작업: 회원 인증

- 입력: plan.md, data-model.md, quickstart.md, ../spec.md, ../contracts/

## 형식

`- [ ] T001 [P] [<PREFIX>-US-N] 설명과 파일 경로`

- `[P]`: 다른 파일을 다루고 앞선 작업에 의존하지 않아 병렬로 할 수 있습니다.
- `[<PREFIX>-US-N]`: 이 작업이 속한 시나리오. 시나리오 단계의 작업에만 붙입니다.
- 필드 제약을 구현하는 작업은 `data-model.md`의 `<엔티티>.<필드>`를 적습니다.

## 1단계: 준비

- [X] T001 마이그레이션으로 `sessions`, `login_attempts` 테이블을 만들고 `members.email`에 길이 제약을 더합니다. 필수, 기본 키, 참조, 기본값, 범위 CHECK는 data-model.md의 Session.tokenHash~expiresAt, LoginAttempt.email~lockedUntil, Member.email(100자 이하) 그대로 겁니다. 값은 data-model.md에서 읽습니다. 검증: 개발 DB와 테스트 DB에 `goose up` 뒤 `goose down`, 다시 `up`이 성공합니다. `backend/db/migrations/00002_create_sessions_login_attempts.sql`
- [X] T002 계약의 `common.yaml`, `members.yaml`, `sessions.yaml` 생성을 연결하고 코드를 생성합니다. `generate.go`에 세 파일의 모델 생성 줄을 더합니다. `common.yaml`은 경로가 없어 기본 설정으로는 모델이 생성되지 않으므로, `output-options.skip-prune: true`를 둔 `common.cfg.yaml`로 생성합니다. `models.cfg.yaml`에 `./common.yaml: "-"`, `server.cfg.yaml`에 세 파일의 `import-mapping`을 더합니다(각 파일의 주석). 백엔드와 프론트엔드 코드를 다시 생성합니다. 검증: `go vet ./...` 통과, `frontend/lib/api/schema.gen.ts`에 `/members`, `/members/me`, `/sessions`가 있고 게시글 열람 테스트가 그대로 통과합니다. `backend/internal/api/generate.go`, `backend/internal/api/common.cfg.yaml`, `backend/internal/api/models.cfg.yaml`, `backend/internal/api/server.cfg.yaml`, `backend/internal/api/*.gen.go`, `frontend/lib/api/schema.gen.ts`
  - 구현 시 확인: PM이 scratchpad에서 같은 설정으로 생성해 `go vet` 통과를 봤습니다. 생성된 `SignUp201ResponseHeaders.SetCookie`가 `runtime.StyleParamWithOptions`를 거쳐도 쿠키 문자열(`;`, `=`, `+`, `/`)을 바꾸지 않는 것도 확인했습니다. `server.cfg.yaml`의 `output`은 실행한 폴더 기준이라 `go generate`(`backend/internal/api`에서 실행)로 만듭니다.

## 2단계: 기반

- [X] T003 `internal/auth` 패키지를 테스트 먼저 만듭니다. 테스트(`auth_test.go`, DB 없음): 이메일 정규화와 형식(data-model.md Member.email: `name@example.com` 맞음, `name@example`, `@example.com`, `a b@example.com`, `a@@example.com`, 101자 틀림, 100자 맞음, ` Minji@Example.COM ` → `minji@example.com`), 닉네임(Member.nickname: 앞뒤 공백 제거, 1자와 13자 틀림, 2자와 12자 맞음, 한글은 글자 수로), 비밀번호("입력값 규칙" password: 7자 틀림, 영문만, 숫자만 틀림, `abcd1234`와 `abcd123!` 맞음, CB-D-018), 확인 불일치, 해시가 `$argon2id$v=19$m=19456,t=2,p=1$`로 시작하고 같은 비밀번호도 솔트가 달라 해시가 다르며 확인은 맞는 비밀번호에만 참(docs ADR-0008), 세션 ID가 32바이트 base64url이고 매번 다르며 해시는 SHA-256(data-model.md Session). 구현: 가입 입력값 검사는 틀린 입력창과 `reason`을 모두 돌려줍니다(plan.md 3절 "가입 검사 순서"). `backend/internal/auth/auth.go`, `backend/internal/auth/auth_test.go`, `backend/go.mod`, `backend/go.sum`
- [X] T004 테스트 DB 도우미를 고칩니다. 비우는 테이블에 `sessions`, `login_attempts`를 더하고, 알려진 비밀번호로 회원을 넣는 함수(비밀번호를 `internal/auth`로 해시)와 세션을 넣는 함수(만료 시각 지정)를 둡니다. 기존 `InsertMember`는 그대로 둡니다. `backend/internal/testdb/testdb.go`
  - 구현 시 확인: `testdb`가 `internal/auth`를 import해도 import 순환이 없는지. 있으면 테스트에서 해시를 만들어 넘깁니다.
- [X] T005 서버에 세션 조회와 Origin 확인을 더합니다. 세션 쿠키 값으로 유효한 세션(data-model.md Session "유효한 세션")의 회원을 찾는 쿼리와 도우미를 둡니다. `GET`, `HEAD`, `OPTIONS`가 아닌 요청의 `Origin` 헤더가 `APP_ORIGIN`과 다르거나 없으면 403 `Error`를 주는 `http.Handler` 미들웨어를 `Handler`에 겁니다(plan.md 3절 "CSRF"). `main.go`가 `APP_ORIGIN`(기본 `http://localhost:3000`)을 읽어 넘깁니다. Playwright의 Go 서버에 `APP_ORIGIN=http://localhost:13000`을 줍니다. 검증: `go build ./...`, 게시글 열람 테스트와 E2E가 그대로 통과합니다(`GET`은 Origin을 보지 않습니다). `backend/db/queries/sessions.sql`, `backend/internal/db/`, `backend/internal/server/server.go`, `backend/cmd/server/main.go`, `frontend/playwright.config.ts`
  - 구현 시 확인: Next.js가 `/api`를 Go 서버로 넘길 때 브라우저의 `Origin` 헤더를 그대로 전하는지. 전하지 않으면 정상 가입, 로그인도 403이 됩니다. 그때는 PM에게 올립니다.
  - 구현 시 확인: `__Host-`와 `Secure`가 붙은 쿠키를 `http://localhost`에서 브라우저가 저장하는지. Chromium은 localhost를 안전한 출처로 봅니다. 수동 확인은 Chromium 계열 브라우저로 합니다.
- [X] T006 [P] 프론트엔드 API 클라이언트를 나눕니다. 서버용은 요청의 `Cookie` 헤더를 실어 보낼 수 있게 하고, 브라우저용은 기준 주소 `/api`로 둡니다(plan.md 3절 "API 호출 위치"). 기존 게시글 화면의 호출은 바꾸지 않아도 됩니다. `frontend/lib/api/client.ts`
- [X] T007 [P] E2E DB 도우미를 고칩니다. `resetDb`가 `sessions`, `login_attempts`도 비우고, 알려진 비밀번호의 회원을 DB에 직접 넣는 도우미를 둡니다(`frontend/AGENTS.md`). 비밀번호 해시는 `internal/auth`로 미리 계산한 Argon2id PHC 문자열을 상수로 두고, 어떤 비밀번호의 해시인지 주석에 적습니다. 잠금 시간을 지나게 하는 SQL 도우미(`login_attempts.locked_until`을 과거로)도 둡니다(docs ADR-0007). `frontend/e2e/db.ts`

**체크포인트**: 기반이 준비되어 시나리오 구현을 시작할 수 있습니다. `scripts/check.sh` exit 0.

## 3단계: CB-US-3 회원가입 (P1) MVP

- 목표: 방문자가 가입하면 바로 로그인 상태로 목록에 도착하고, 규칙에 맞지 않거나 중복된 값은 입력창 아래 안내와 함께 거절됩니다.
- 단독 테스트: 빈 서비스에서 가입 화면만으로 가입 성공과 각 거절 조건을 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-3 시나리오 1 (가입하면 로그인 상태로 목록) | `backend/internal/server/members_test.go`: `TestSignUp_CreatesMemberAndSession`<br>`frontend/e2e/signup.spec.ts`: "가입하면 로그인 상태로 목록에 도착한다" | T008, T009 |
| CB-US-3 시나리오 2 (이메일, 닉네임 중복) | `backend/internal/server/members_test.go`: `TestSignUp_Duplicate`<br>`frontend/e2e/signup.spec.ts`: "중복된 이메일과 닉네임은 입력창 아래에 안내한다" | T008, T009 |
| CB-US-3 시나리오 3 (비밀번호 확인 불일치) | `backend/internal/auth/auth_test.go`: 확인 불일치 경우<br>`backend/internal/server/members_test.go`: `TestSignUp_InvalidInput`<br>`frontend/e2e/signup.spec.ts`: "규칙에 맞지 않는 값은 가입되지 않는다" | T003, T008, T009 |
| CB-US-3 시나리오 4 (닉네임 1자, 13자) | `backend/internal/auth/auth_test.go`: 닉네임 경우<br>`backend/internal/server/members_test.go`: `TestSignUp_InvalidInput`<br>`frontend/e2e/signup.spec.ts`: "규칙에 맞지 않는 값은 가입되지 않는다" | T003, T008, T009 |
| CB-US-3 시나리오 5 (비밀번호 7자, 영문만) | `backend/internal/auth/auth_test.go`: 비밀번호 경우<br>`backend/internal/server/members_test.go`: `TestSignUp_InvalidInput`<br>`frontend/e2e/signup.spec.ts`: "규칙에 맞지 않는 값은 가입되지 않는다" | T003, T008, T009 |

### 테스트

<!-- 구현보다 먼저 작성하고, 실패하는 것을 확인합니다. -->

- [X] T008 [P] [CB-US-3] `POST /members`, `GET /members/me` 핸들러 테스트를 테스트 DB에서 씁니다. 요청에는 `Origin: <APP_ORIGIN>`을 답니다. `TestSignUp_CreatesMemberAndSession`: 유효한 값 → 201, 본문 `nickname`, `Set-Cookie`가 `__Host-session=`으로 시작하고 `Path=/`, `Max-Age=86400`, `Secure`, `HttpOnly`, `SameSite=Lax`를 가집니다. DB의 회원 이메일은 정규화된 값(Member.email), role은 `member`, 해시는 `$argon2id$`(Member.passwordHash). 받은 쿠키로 `GET /members/me` → 200과 같은 `nickname`. `TestSignUp_Duplicate`: 이미 있는 이메일(대소문자만 다른 것 포함)과 닉네임 → 409, `fields`에 두 칸 모두 `duplicate`, 회원 수 그대로. `TestSignUp_InvalidInput`: 표 기반으로 이메일 형식, 닉네임 1자와 13자, 비밀번호 7자와 영문만, 확인 불일치 → 400과 해당 `field`, `reason`(`invalid`, 확인은 `mismatch`). 틀린 값 넷을 함께 보내면 `fields` 넷. 입력값이 틀리면 중복이어도 400입니다. 같은 이메일로 동시에 가입 요청 여러 개 → 하나만 201, 나머지는 409와 `fields`의 `email` `duplicate`, 회원 하나. 이 밖에: `Origin` 없음과 다른 출처 → 403. 유효한 세션 쿠키를 실은 가입 → 403. `TestGetMe`: 쿠키 없음, 없는 세션, 만료된 세션(Session.expiresAt 과거) → 401. 오류 응답은 상태 코드와 `Error` JSON만 봅니다(`backend/AGENTS.md`). `backend/internal/server/members_test.go`
- [X] T009 [CB-US-3] 회원가입 E2E를 씁니다. "가입하면 로그인 상태로 목록에 도착한다": 머리글 "회원가입" → `/signup`, 네 칸을 레이블로 찾아 입력하고 "가입하기" → 주소 `/`, 머리글에 "<닉네임> 님", "로그인"과 "회원가입" 링크 없음. "중복된 이메일과 닉네임은 입력창 아래에 안내한다": 가입된 회원과 같은 이메일, 닉네임 → 두 칸 아래 `SignupDup.dc.html`의 문구, "로그인하러 가기" 링크(`/login`), 주소 `/signup` 그대로. "규칙에 맞지 않는 값은 가입되지 않는다": 확인 불일치, 닉네임 `별`과 13자, 비밀번호 `abcdefg`와 `abcdefgh`, 이메일 `minji.park@example` 각각 → 해당 칸 아래 `SignupFormat.dc.html`의 문구, 입력창 `aria-invalid="true"`, 가입되지 않음(머리글 그대로). 네 칸을 한꺼번에 틀리면 네 문구가 함께 보입니다. 이 밖에: 오류가 없는 닉네임, 비밀번호 칸에는 `Signup.dc.html`의 안내 문구. 로그인한 상태로 `/signup` → `/`. `frontend/e2e/signup.spec.ts`

### 구현

<!-- 순서: 모델 → 서비스 → 엔드포인트 → 화면 → 통합 -->

- [X] T010 [CB-US-3] 회원 쿼리를 씁니다. 회원 넣기(Member.email, Member.nickname, Member.passwordHash), 이메일 또는 닉네임 중복 확인(Member.role은 넣지 않고 DB 기본값 `member`를 씁니다), 세션 넣기(Session.tokenHash, Session.memberId, Session.expiresAt)를 sqlc로 생성합니다. Session.expiresAt은 이 SQL에서 `now() + interval '24 hours'`로만 계산합니다(docs ADR-0009). `backend/db/queries/members.sql`, `backend/db/queries/sessions.sql`, `backend/internal/db/`
- [X] T011 [CB-US-3] `SignUp`, `GetMe` 핸들러를 구현합니다. 유효한 세션이면 403. 입력값 검사(`internal/auth`) → 400 `fields`. 중복 확인 → 409 `fields`. 회원과 세션(Session.tokenHash는 `internal/auth`로 만든 세션 ID의 해시, Session.expiresAt은 T010의 SQL)을 한 트랜잭션으로 넣고 201과 `Set-Cookie`(plan.md 3절 "세션"). 동시 가입으로 고유 제약에 걸리면 409. `GetMe`는 유효한 세션의 `Me`, 아니면 401. 검증: T008 통과. `backend/internal/server/members.go`
  - 구현 시 확인: 고유 제약 위반을 이메일과 닉네임 중 어느 쪽인지 구분하는 방법(pgx 오류의 제약 이름).
- [X] T012 [CB-US-3] 머리글 오른쪽을 만듭니다. 서버에서 요청 쿠키로 `GET /members/me`를 부르고, 로그인했으면 "<닉네임> 님"(`ListMember.dc.html`), 아니면 "로그인"과 "회원가입" 링크(`Main.dc.html`)를 보입니다. "로그인" 링크의 `next`는 plan.md 3절 "로그인 뒤 돌아가기"(로그인 화면은 T020에서 만듭니다). `frontend/app/layout.tsx`, `frontend/app/header-account.tsx`
  - 구현 시 확인: Server Component가 요청의 `Cookie` 헤더를 Go 서버로 넘길 때 `__Host-session`이 빠지지 않는지.
  - 구현 시 확인: `cacheComponents: true`에서 쿠키를 읽는 머리글에 필요한 `Suspense` 경계와, 지금 경로를 읽는 방법(레이아웃은 경로를 받지 않습니다. `usePathname`, `useSearchParams`를 쓰는 가장 작은 Client Component).
- [X] T013 [CB-US-3] 회원가입 화면을 만듭니다. 로그인했으면 렌더링 전에 `/`로 보냅니다(plan.md 3절 "로그인한 회원의 가입, 로그인", `frontend/proxy.ts`). `page.tsx`는 폼을 그립니다. 폼(Client Component)은 `Signup.dc.html`대로 이메일, 닉네임, 비밀번호, 비밀번호 확인 칸과 "가입하기", "이미 회원이신가요? 로그인"(`/login`)을 두고, `noValidate`로 브라우저 검사를 끕니다. 브라우저용 클라이언트로 `POST /members`를 부르고, 201이면 `/`로 가며 머리글을 새로 그립니다. 400, 409면 `fields`의 칸 아래에 plan.md 3절 "시안의 제안 문구"의 문구를 보입니다(plan.md 3절 "입력창 오류 표시"). 403이면 `/`로 갑니다(plan.md 3절 "예상하지 못한 응답"). 문서 제목과 `label`, `autocomplete`, `aria-*`는 시안을 따릅니다. `frontend/app/signup/page.tsx`, `frontend/app/signup/signup-form.tsx`
  - 구현 시 확인: 가입 뒤 머리글까지 새로 그리는 방법(`router.push` 뒤 `router.refresh()` 또는 전체 이동).
  - 구현 시 확인: Next.js의 `/api` 전달이 Go 서버의 `Set-Cookie`를 바꾸지 않고 브라우저까지 전하는지. 바뀌면 가입 뒤에도 로그인 상태가 되지 않습니다.
- [X] T014 [CB-US-3] T009 E2E를 통과시키고 `scripts/check.sh`를 실행합니다.

**체크포인트**: CB-US-3이 "완료 정의 > 시나리오"를 모두 충족합니다.

## 4단계: CB-US-4 로그인 (P1)

- 목표: 방문자가 이메일과 비밀번호로 로그인해 보던 화면으로 돌아가고, 5회 연속 실패하면 10분 동안 로그인할 수 없습니다.
- 단독 테스트: 회원 계정을 미리 넣고 로그인 성공, 실패 문구, 잠금, 복귀를 확인합니다.

### 수용 시나리오와 테스트

| 수용 시나리오 | 검증하는 테스트 | 테스트 작업 |
|---|---|---|
| CB-US-4 시나리오 1 (상세에서 로그인하면 상세로 돌아감) | `frontend/lib/next-path.test.ts`: `safeNextPath`<br>`backend/internal/server/sessions_test.go`: `TestLogIn_Success`<br>`frontend/e2e/login.spec.ts`: "로그인하면 보던 상세 화면으로 돌아간다" | T015, T016 |
| CB-US-4 시나리오 2 (틀린 비밀번호) | `backend/internal/server/sessions_test.go`: `TestLogIn_WrongPassword`<br>`frontend/e2e/login.spec.ts`: "틀린 비밀번호는 오류 문구가 보이고 로그인되지 않는다" | T015, T016 |
| CB-US-4 시나리오 3 (5회 실패 뒤 10분 잠금) | `backend/internal/server/sessions_test.go`: `TestLogIn_LocksAfterFiveFailures`<br>`frontend/e2e/login.spec.ts`: "5회 연속 실패하면 올바른 비밀번호로도 로그인되지 않는다" | T015, T016 |
| CB-US-4 시나리오 4 (글쓰기에서 로그인하면 작성 화면) | CB-US-5 기능에서 검증합니다(CB-D-017). 이 기능에서는 시나리오 1의 테스트가 같은 `next` 장치를 검증합니다 | — |

### 테스트

- [X] T015 [P] [CB-US-4] 로그인 테스트를 씁니다. 백엔드(테스트 DB, 요청에 `Origin`): `TestLogIn_Success`: 알려진 비밀번호의 회원 → 201, `Me`, `Set-Cookie`(T008과 같은 속성), 받은 쿠키로 `GET /members/me` 200. 이메일 대소문자와 앞뒤 공백이 달라도 성공. 성공하면 그 이메일의 LoginAttempt.failedCount가 0. `TestLogIn_WrongPassword`: 틀린 비밀번호 → 401, `remainingAttempts` 4, 쿠키 없음. 가입되지 않은 이메일도 401, 4. `TestLogIn_LocksAfterFiveFailures`: 같은 이메일로 틀린 비밀번호 4번(`remainingAttempts` 4, 3, 2, 1) → 5번째 429와 `lockedUntil`(요청 시각 + 10분, 몇 초 오차 허용) → 올바른 비밀번호도 429, `lockedUntil` 그대로. `locked_until`을 과거로 바꾸면 올바른 비밀번호로 201. 이 밖에: 실패 3번 뒤 성공하면 다음 실패의 `remainingAttempts`가 다시 4. 잠금 해제 뒤 첫 실패도 4. 빈 이메일, 공백만 있는 이메일, 빈 비밀번호 → 400이고 횟수 그대로. `Origin` 없음 → 403. 유효한 세션 쿠키를 실은 로그인 → 403. 동시에 틀린 요청 5개 → 횟수가 빠지지 않아 잠깁니다(data-model.md LoginAttempt). 단위(Vitest): `safeNextPath`가 `/posts/1`, `/?page=2`는 그대로, 없음, 빈 문자열, `//example.com`, `/\example.com`, `https://example.com`, `/login`, `/login?next=/`, `/signup`, 탭이나 줄바꿈이 든 `/\t/example.com`과 `/\n/example.com`, `%09`나 `%0A`로 인코딩된 값이 디코딩된 경우는 `/`(plan.md 3절 "로그인 뒤 돌아가기"). 잠금 화면 표시 함수: `lockedUntil`의 Asia/Seoul `HH:mm`, 남은 시간 "M분 S초"(9분 12초, 0분 5초, 0 이하는 0). `backend/internal/server/sessions_test.go`, `frontend/lib/next-path.test.ts`, `frontend/lib/format.test.ts`
- [X] T016 [CB-US-4] 로그인 E2E를 씁니다(T007의 도우미로 회원을 만듭니다). "로그인하면 보던 상세 화면으로 돌아간다": 게시글 상세 `/posts/{id}`에서 머리글 "로그인" → 주소 `/login?next=%2Fposts%2F{id}`, 로그인 → 주소 `/posts/{id}`, 머리글 "<닉네임> 님". "틀린 비밀번호는 오류 문구가 보이고 로그인되지 않는다": `LoginError.dc.html`의 문구와 "(남은 횟수 4회)", 주소 `/login` 그대로, 머리글 "로그인" 그대로. "5회 연속 실패하면 올바른 비밀번호로도 로그인되지 않는다": 틀린 비밀번호 5번 → `LoginLocked.dc.html`의 제목과 문구(해제 시각 `HH:mm`), "남은 시간 N분 N초", 로그인 버튼 비활성. 이메일 칸을 다시 입력하면 버튼이 켜지고, 올바른 비밀번호로 로그인해도 잠금 문구가 다시 보이고 로그인되지 않습니다. Playwright 시계(`page.clock`)로 10분을 넘기면 잠금 안내가 사라지고 로그인 버튼이 켜집니다(plan.md 3절 "로그인 잠금 화면"). 도우미로 잠금 시간을 지나게 한 뒤에는 로그인됩니다. 이 밖에: 머리글 없이 `/login`으로 직접 와서 로그인 → `/`. `/login?next=//example.com` → 로그인 뒤 `/`. 로그인한 상태로 `/login` → `/`. 로그인 화면의 "회원가입" 링크 → `/signup`, 거기서 가입해도 `next`가 아니라 `/`에 도착합니다(프로젝트 스펙 엣지 케이스. 로그인 화면이 필요해 T009에서 옮김). `frontend/e2e/login.spec.ts`
  - 구현 시 확인: E2E에서 1초마다 줄어드는 남은 시간은 값 대신 형식으로 확인합니다(시계에 따라 흔들립니다).
  - 구현 시 확인: `page.clock`은 브라우저 시계만 옮깁니다. 서버의 잠금 판정은 실제 시각이라, 화면 확인(안내가 사라지고 버튼이 켜짐)과 서버 확인(DB 도우미로 잠금을 지나게 한 뒤 로그인)을 나눠 씁니다.

### 구현

- [X] T017 [CB-US-4] 로그인 쿼리를 씁니다. 이메일로 회원 읽기, 그 이메일의 LoginAttempt 읽기, 실패 기록(LoginAttempt.failedCount, LoginAttempt.lockedUntil을 data-model.md LoginAttempt 상태 전이대로 한 SQL 문으로: 잠금이 지났으면 0부터, 4번째 다음 실패면 잠금과 0), 성공 시 횟수 0으로 되돌리기를 sqlc로 생성합니다. `backend/db/queries/login_attempts.sql`, `backend/db/queries/members.sql`, `backend/internal/db/`
  - 구현 시 확인: 실패 기록 문이 `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`으로 동시 요청에서 횟수를 빠뜨리지 않는지(T015 동시 요청 경우).
- [X] T018 [CB-US-4] `LogIn` 핸들러를 구현합니다. 유효한 세션이면 403. 이메일 정규화(Member.email) 뒤 이메일이나 비밀번호가 비어 있으면 400(data-model.md LoginAttempt 아래 메모) → 잠겼으면 429 `lockedUntil`. 회원이 없거나 비밀번호가 틀리면 실패 기록 뒤 401 `remainingAttempts`, 이번 실패로 잠겼으면 429 `lockedUntil`. 맞으면 횟수(LoginAttempt.failedCount)를 0으로 되돌리고 세션(Session.tokenHash, Session.expiresAt, T011과 같은 방식)을 만들어 201과 `Set-Cookie`. 검증: T015 백엔드 통과. `backend/internal/server/sessions.go`
- [X] T019 [P] [CB-US-4] 로그인 뒤 돌아갈 경로 검사(`safeNextPath`)와 잠금 표시 함수(`HH:mm`, "M분 S초")를 구현합니다. 검증: T015 단위 테스트 통과. `frontend/lib/next-path.ts`, `frontend/lib/format.ts`
- [X] T020 [CB-US-4] 로그인 화면을 만듭니다. 로그인했으면 렌더링 전에 `/`로 보냅니다(T013과 같은 proxy). `page.tsx`는 `searchParams.next`를 폼에 넘깁니다. 폼(Client Component)은 `Login.dc.html`대로 이메일, 비밀번호(`required`)와 "로그인", "아직 회원이 아니신가요? 회원가입"(`/signup`)을 둡니다. 브라우저용 클라이언트로 `POST /sessions`를 부르고, 201이면 `safeNextPath(next)`로 가며 머리글을 새로 그립니다. 401이면 `LoginError.dc.html`, 429면 `LoginLocked.dc.html`대로 `role="alert"` 안내를 보입니다(문구는 plan.md 3절 "시안의 제안 문구", 동작은 "로그인 잠금 화면"). 403이면 `/`로 갑니다(plan.md 3절 "예상하지 못한 응답"). `frontend/app/login/page.tsx`, `frontend/app/login/login-form.tsx`
- [X] T021 [CB-US-4] T016 E2E를 통과시키고 `scripts/check.sh`를 실행합니다.

**체크포인트**: CB-US-4의 수용 시나리오 1~3이 "완료 정의 > 시나리오"를 모두 충족합니다. 시나리오 4는 CB-US-5에서 검증합니다(CB-D-017).

## 5단계: 마무리

- [X] T022 quickstart.md의 시나리오와 자동 검증을 실행하고 결과를 `progress.md`에 남깁니다.
- [X] T023 docs ADR-0008의 확인 방법을 실행합니다: 가입한 회원의 `password_hash`가 `$argon2id$`로 시작하고, `golang.org/x/crypto`를 import하는 손으로 쓴 코드는 `backend/internal/auth/`뿐입니다.
- [X] T024 docs ADR-0006의 확인 방법을 다시 실행합니다: `oapi-codegen/runtime`을 import하는 파일은 `*.gen.go`뿐입니다.
- [X] T025 docs ADR-0007의 확인 방법을 실행합니다: 테스트 파일과 `backend/internal/testdb/` 밖의 `backend/` 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다.
- [X] T026 인증 정보 확인: 프론트엔드 코드가 세션 ID를 읽거나 브라우저 저장소(`localStorage`, `sessionStorage`, `document.cookie`)에 두지 않습니다(`docs/tech-stack.md` 기술 제약).
- [X] T027 문서를 갱신합니다. `docs/tech-stack.md` 스택 표에 `golang.org/x/crypto`(버전은 `backend/go.mod`, 용도 Argon2id 비밀번호 해시, 근거 docs ADR-0008)를 더합니다. `docs/architecture.md` 환경 변수 표에 `APP_ORIGIN`(Go 서버, 앱 출처, CSRF용 Origin 확인, 기본 `http://localhost:3000`)을 더합니다. 루트 레이아웃 머리글의 "로그인 기능에서 채운다" 주석을 지웁니다. `docs/tech-stack.md`, `docs/architecture.md`, `frontend/app/layout.tsx`

- [X] T028 `app/login/page.tsx`, `app/signup/page.tsx`의 `getMe()` 확인과 `redirect()`를 지웁니다. 같은 확인을 `frontend/proxy.ts`가 렌더링 전에 하고, proxy는 세션 쿠키가 있을 때만 돌며 페이지 확인도 쿠키가 있어야 참이라 빠지는 경우가 없습니다(PM 결정 2026-12-10). 검증: 로그인한 상태로 `/login`, `/signup`을 열면 HTTP 리다이렉트로 `/`에 가는 기존 E2E 통과, `scripts/check.sh` exit 0. `frontend/app/login/page.tsx`, `frontend/app/signup/page.tsx`

## 의존성과 실행 순서

- 준비 → 기반 → CB-US-3 → CB-US-4 → 마무리
- 시나리오 사이 의존성: CB-US-4는 CB-US-3의 회원 쿼리, 세션 만들기(T010, T011), 머리글(T012)을 씁니다. CB-US-4의 E2E는 T007의 도우미로 회원을 넣습니다.
- 시나리오 안에서: 테스트 → 모델 → 서비스 → 엔드포인트 → 화면 → 통합
- T001 → T002 → T003 → T004. T005, T006, T007은 T002 뒤 병렬. T004(테스트 DB 도우미)는 T003의 해시 함수를 씁니다. T007의 해시 상수도 T003으로 만듭니다.

## 완료 정의

<!-- 완료는 이 목록으로만 판정합니다. 각 항목은 실행한 명령과 출력(또는 그 요약과 exit code)을 증거로 남깁니다. "통과했다"는 말만으로는 완료로 보지 않습니다. -->

### 시나리오

- [X] 수용 시나리오마다 검증하는 테스트가 있고, 모두 통과합니다(CB-US-4 시나리오 4는 CB-D-017에 따라 제외)
- [X] 이 시나리오 단계의 작업이 모두 체크되어 있습니다
- [X] quickstart.md의 해당 시나리오를 실행해 기대 결과를 확인했습니다

### 기능

- [X] 모든 시나리오가 "완료 정의 > 시나리오"를 충족합니다
- [X] quickstart.md의 자동 검증 명령 `scripts/check.sh`가 exit code 0으로 끝납니다
- [X] docs ADR-0004: `scripts/check.sh`의 "생성 코드가 원본(계약, SQL)과 맞는지 확인" 단계가 통과합니다(다시 생성해도 변경 없음)
- [X] docs ADR-0006: `oapi-codegen/runtime`을 import하는 파일이 `*.gen.go`뿐입니다(T024)
- [X] docs ADR-0007: 애플리케이션 코드에서 SQL 문자열을 직접 실행하는 곳이 없습니다(T025)
- [X] docs ADR-0008: 비밀번호 해시가 Argon2id이고, `backend/go.mod`의 직접 의존성 중 `docs/tech-stack.md`에 없는 것이 없습니다(T023, T027)
- [X] docs ADR-0009: 만료된 세션 쿠키로 `GET /members/me`가 401입니다(T008 `TestGetMe`)
- [X] docs ADR-0003, `docs/tech-stack.md`: 인증 정보가 `HttpOnly` 쿠키로만 오가고 화면이 세션 ID를 다루지 않습니다(T026)
- [X] 코드 리뷰의 발견 사항을 처리하고 progress.md에 남겼습니다
- [X] QA가 통과를 보고했습니다
- [X] 사용자가 완료를 확인했습니다
