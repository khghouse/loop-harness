# 진행 기록: 회원 인증

<!-- 역할 표는 바뀌면 고친다. 로그는 덧붙이기만 하고, 이미 쓴 항목은 고치지 않는다. 규칙은 harness/roles/README.md. -->

## 역할

| 역할 | 세션 이름 | 세션 ID | 시작일 | 상태 |
|---|---|---|---|---|
| PM | PM member-auth | local_97b6debe-bc9e-46fd-ace0-cf4506767e8f | 2026-12-09 | 진행 중 |
| QA | QA member-auth | local_94dfa0f9-d645-4b04-8dc6-1bc11699177e | 2026-12-09 | 진행 중 |
| 구현 | 구현 member-auth | local_edbd4d7f-2ffa-4ca7-8e50-de474231687f | 2026-12-09 | 진행 중 |

## 로그

<!--
형식: - <YYYY-MM-DD> [종류] 내용
종류: 리뷰 처리, 이슈, 에스컬레이션, 결정, 상태 변경
- 리뷰 처리: 출처 / 지적 / 판단(수용, 반려, 에스컬레이션)과 근거 / 반영(커밋 또는 파일) / 처리한 역할
- 결정: 결정한 사람 / 내용 요약 / 기록 위치(문서와 ID)
-->

- 2026-12-09 [결정] 사용자 / 기능 범위를 프로젝트 스펙의 CB-US-3(회원가입), CB-US-4(로그인)로 정함 / 이 파일
- 2026-12-09 [상태 변경] 기능 명세 작성 시작 / PM
- 2026-12-09 [결정] 사용자 / 비밀번호 해시는 Argon2id(`golang.org/x/crypto`) / docs ADR-0008
- 2026-12-09 [결정] 사용자 / 로그인 세션은 만든 뒤 24시간 절대 만료 / docs ADR-0009
- 2026-12-09 [결정] 사용자 / CB-US-4 수용 시나리오 4는 CB-US-5 기능에서 검증하고, 이 기능은 로그인 뒤 돌아가는 장치(`next`)를 만든다 / spec.md CB-D-017, plan.md 1절
- 2026-12-09 [결정] 사용자 / 비밀번호 "영문과 숫자 조합"은 영문 1자 이상과 숫자 1자 이상을 포함한다는 뜻이고 다른 문자도 허용 / spec.md CB-D-018, data-model.md "입력값 규칙"
- 2026-12-09 [결정] 사용자 / 로그인과 회원가입 시안의 제안 문구를 모두 채택(남은 횟수, 잠금 해제 시각, 남은 시간 포함) / plan.md 3절 "시안의 제안 문구"
- 2026-12-09 [결정] PM / 스펙과 결정이 정하지 않은 동작: 이메일은 앞뒤 공백 제거와 소문자로 정규화, 닉네임은 앞뒤 공백 제거, 가입되지 않은 이메일도 실패 횟수를 세고 같은 응답, 로그인 성공과 잠금 해제 시 횟수 0, 잠긴 동안의 시도는 횟수와 해제 시각을 바꾸지 않음, 로그인한 회원의 가입과 로그인은 화면은 `/`로 보내고 API는 403, `Error`를 `common.yaml`로 옮겨 선택 필드 추가, CSRF용 `APP_ORIGIN` 환경 변수 / plan.md 3절, data-model.md
- 2026-12-09 [상태 변경] 기능 명세 초안 작성(plan.md, data-model.md, quickstart.md, tasks.md, contracts/common.yaml, members.yaml, sessions.yaml, posts.yaml의 Error 참조, openapi.yaml 경로 등록). oapi-codegen 2.9와 openapi-typescript 7.13으로 scratchpad에서 생성해 `go vet` 통과 확인. `common.yaml`은 `skip-prune`이 있어야 모델이 생성된다 / PM
- 2026-12-09 [결정] 사용자 / 이메일은 대소문자를 구분하지 않는다(대소문자만 다른 이메일은 중복) / spec.md CB-D-019, data-model.md Member.email
- 2026-12-09 [결정] 사용자 / 이메일 최대 길이는 현실적인 값으로 두라는 지시에 따라 PM이 100자로 정함(리뷰 Q1의 254자 대신) / data-model.md Member.email, tasks.md T001
- 2026-12-09 [리뷰 처리] 명세 리뷰 1회차 / HIGH 1, MEDIUM 5, LOW 2, Q 3 / 모두 수용. E1(필드 인용 누락): T011, T017, T018에 Session, LoginAttempt 필드 인용, Session.expiresAt은 T010의 SQL에서만 계산. C1(`next`의 탭, 줄바꿈 우회): 제어 문자와 `\` 거절, 앱 출처 기준 URL 해석의 출처 비교로 바꾸고 T015에 경우 추가. C2(처리하지 않는 응답): 403은 `/`로, 5xx와 네트워크 오류는 화면 정의가 없어 범위 밖(plan.md 3절 "예상하지 못한 응답"). C3: T016에 `page.clock`으로 잠금 해제 화면 확인. C4: T008에 동시 가입. E2: 완료 정의에 ADR-0009. A1: 머리글 `next`는 T012만. F1: auth 패키지를 T003, 테스트 DB 도우미를 T004로 바꿈. Q1: 이메일 대소문자는 사용자 결정(CB-D-019), 형식은 시안 근거, 길이는 사용자 지시로 100자, 닉네임은 글자 그대로 비교. Q2: E2E 회원은 미리 계산한 Argon2id 해시로 DB에 직접 넣음(`frontend/AGENTS.md`). Q3: Origin 확인을 GET, HEAD, OPTIONS 밖의 모든 메서드로 넓히고 GET 상세는 제외(plan.md 3절 "CSRF"). "구현 시 확인" 중 Origin 전달과 localhost 쿠키는 T005 메모로, Set-Cookie 순서는 quickstart 문구로 반영. 가입되지 않은 이메일의 응답 시간 차이는 가입 화면 중복 안내가 이미 가입 여부를 알려 맞추지 않음 / spec.md, plan.md, data-model.md, quickstart.md, tasks.md / PM
- 2026-12-09 [리뷰 처리] 명세 리뷰 2회차(새 리뷰어) / CRITICAL 0, HIGH 0, MEDIUM 1, LOW 2, Q 2. 종료 조건 충족으로 리뷰 종료 / B1(공백만 있는 이메일) 수용: 정규화 뒤 값으로 비어 있는지 보고 400, 횟수에 세지 않음(data-model.md LoginAttempt 메모, T015, T018). F1 수용: `Error.fields` 설명을 400과 409에 맞춤. E1 수용: T010에 Member.role은 DB 기본값. Q1(이메일 100자의 기록 위치): 사용자 지시에 따른 제약이라 프로젝트 스펙 CB-D-020으로 기록. Q2(GET 상세의 Origin 제외): 1회차 처리 방안을 사용자가 "권장대로"로 승인했다. plan.md 3절 "CSRF"에 사용자 확인으로 적음. "구현 시 확인" 3건(`Set-Cookie` 전달, Server Component의 쿠키 전달, `page.clock`과 서버 시각)을 T012, T013, T016 메모로 옮김 / spec.md, plan.md, data-model.md, tasks.md, contracts/common.yaml / PM
- 2026-12-09 [상태 변경] 기능 명세 초안 완료, 사용자 확정 대기 / PM
- 2026-12-09 [결정] 사용자 / 기능 명세 확정 / plan.md 머리말 상태
- 2026-12-09 [상태 변경] 기능 명세 확정, 구현과 QA 테스트 케이스 작성 시작 가능 / PM
- 2026-12-09 [이슈] 구현 / quickstart.md CB-US-3 4번의 13자 닉네임 예시 `가나다라마바사아자차카타`가 실제로는 12자다(규칙상 맞는 값). 13자 예시 `가나다라마바사아자차카타파`를 제안해 PM에게 전달. 테스트는 13자 값으로 쓴다 / 구현
- 2026-12-09 [리뷰 처리] 구현의 [이슈](quickstart CB-US-3 4번의 13자 닉네임 예시가 12자) / 수용: 명세 오류. `가나다라마바사아자차카타`는 12자라 `가나다라마바사아자차카타파`(13자)로 고침. 규칙(data-model.md Member.nickname)은 그대로 / quickstart.md / PM
- 2026-12-09 [상태 변경] QA 테스트 케이스 작성(qa-cases.md QC-001~QC-031과 탐색 항목). CB-US-4 수용 시나리오 4는 CB-D-017에 따라 케이스에서 뺌 / QA
- 2026-12-09 [리뷰 처리] QA 테스트 케이스 PM 확인(qa-cases.md QC-001~QC-031, 탐색) / 스펙에 없는 요구사항 여부 / 모든 케이스의 기대 결과가 프로젝트 스펙, CB-D-017~020, plan.md 3절, data-model.md, 계약, 시안에 근거가 있어 수용. 경계 값(QC-006 12자와 13자, QC-008 100자와 101자, QC-007 앞 공백 8자)과 조회수 2 증가(QC-013, CB-D-015)도 명세와 맞음. 고칠 것 없음 / PM
- 2026-12-09 [결정] PM / QA 탐색 항목 "잠금 화면 새로고침 시 안내가 사라짐" / 기대 동작으로 정함. 잠금 안내는 제출 응답으로만 보이고, 다시 제출하면 서버가 429로 다시 보이게 한다(CB-FR-036은 서버 판정으로 지켜짐). 스펙과 시안이 정하지 않은 동작이라 PM이 정함 / plan.md 3절 "로그인 잠금 화면" / PM
- 2026-12-09 [리뷰 처리] 구현의 질문(T009의 "로그인 화면에서 넘어가 가입하면 목록" 경우가 T020의 로그인 화면을 필요로 해 3단계 체크포인트 T014에서 통과할 수 없음) / 수용: 명세의 작업 순서 오류. 이 경우를 T009에서 빼고 T016(`login.spec.ts`)으로 옮김. 통과 확인은 T021. 검증 내용은 같다 / tasks.md T009, T016 / PM
- 2026-12-09 [상태 변경] CB-US-3 체크포인트 / `scripts/check.sh` exit 0(백엔드 테스트 ok, Vitest 29 passed, E2E 17 passed). `npx playwright test e2e/signup.spec.ts` 5 passed. quickstart CB-US-3 API를 개발 DB에서 실행: 가입 201과 `Set-Cookie: __Host-session=<id>; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Lax`, `password_hash`가 `$argon2id$`, 같은 요청 409와 두 칸 `duplicate`, 네 칸 틀림 400과 `fields` 넷, `abcd123!` 201. 구현 시 확인: Next.js `/api` 전달은 `Origin`과 `Set-Cookie`를 그대로 전하고, Chromium은 localhost에서 `__Host-` 쿠키를 저장하며, Server Component가 넘긴 `Cookie`로 머리글이 로그인 상태를 그린다(E2E로 확인). 가입 뒤 머리글은 `router.push("/")`와 `router.refresh()`로 다시 그린다 / 구현
- 2026-12-10 [상태 변경] CB-US-4 체크포인트(수용 시나리오 1~3, 4는 CB-D-017로 제외) / `scripts/check.sh` exit 0(백엔드 테스트 ok, Vitest 49 passed, E2E 24 passed). `npx playwright test e2e/login.spec.ts` 7 passed. quickstart CB-US-4 API를 개발 DB에서 실행: 로그인 201과 받은 쿠키로 `/members/me` 200, 쿠키 없이 401, 틀린 비밀번호와 가입되지 않은 이메일 모두 401 `remainingAttempts` 4, 이어서 3, 2, 1 뒤 5번째 429 `lockedUntil`(10분 뒤), 올바른 비밀번호도 429와 같은 `lockedUntil`, `locked_until`을 과거로 바꾼 뒤 201. 구현 시 확인: 실패 기록은 `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` 한 문장이고 동시 실패 5개 테스트가 통과한다. 테스트 작성 중 바로잡은 것: Next.js의 `__next-route-announcer__`도 `role="alert"`라 E2E가 `main` 안의 알림만 찾게 했고, Next.js 16은 클라이언트 이동 뒤 이전 화면을 숨긴 채 남겨 로그인 화면에서 가입 화면으로 간 경우는 `main` 안에서 칸을 찾게 했다(기대 값은 그대로) / 구현
- 2026-12-10 [이슈] 구현 / 로그인한 상태로 `/login`, `/signup`을 새로 열면 `page.tsx`의 `redirect()`가 스트리밍 중이라 클라이언트 이동이 되고, 머리글(레이아웃의 Suspense)이 빈 채로 남을 수 있었다(quickstart 브라우저 확인에서 발견, E2E는 타이밍으로 통과). 처리: 두 E2E에 "HTTP 리다이렉트로 보낸다" 확인을 더해 실패를 재현한 뒤, `frontend/proxy.ts`가 세션 쿠키가 있는 `/login`, `/signup` 요청에 `GET /members/me`를 불러 렌더링 전에 `/`로 보내게 했다(Next.js 문서 "Streaming > Status codes"). `page.tsx`의 확인은 tasks.md T013, T020대로 남겼다 / 구현
- 2026-12-10 [상태 변경] T022 quickstart 실행 / 개발 DB를 quickstart "데이터"대로 비우고 Go 서버와 `npm run dev`를 띄워 브라우저로 확인: CB-US-3 1(가입 뒤 `/`, "푸른고래 님", 로그인과 회원가입 링크 없음), 7(로그인 상태로 `/signup`, `/login` → `/`, 머리글 유지). CB-US-4 1(상세 `/posts/1` → 머리글 "로그인" → `/login?next=%2Fposts%2F1` → 로그인 → `/posts/1`, "푸른고래 님"), 2(틀린 비밀번호 문구와 "(남은 횟수 4회)"), 3(5번째에 잠금 제목, 해제 시각 `HH:mm`, "남은 시간 9분 59초", 버튼 비활성, DB로 잠금을 지나게 한 뒤 로그인). CB-US-3 2~6과 CB-US-4 4의 `next` 확인은 같은 기대 결과를 검사하는 E2E(`signup.spec.ts`, `login.spec.ts`)와 앞의 API 실행으로 확인. 자동 검증 `scripts/check.sh` exit 0(Vitest 49 passed, E2E 24 passed). T023: 가입한 회원의 `password_hash`가 `$argon2id$`, `golang.org/x/crypto` import는 `backend/internal/auth/auth.go`뿐. T024: `oapi-codegen/runtime` import는 `backend/internal/api/server.gen.go`뿐. T025: 테스트와 `internal/testdb`, `internal/db` 밖의 `Exec`, `Query`, `QueryRow` 호출 없음(`r.URL.Query()` 한 줄은 SQL이 아님). T026: `frontend/app`, `frontend/lib`에 `localStorage`, `sessionStorage`, `document.cookie` 없고, `__Host-session`은 생성 타입 주석뿐. T027: tech-stack.md에 `golang.org/x/crypto` 0.60, architecture.md에 `APP_ORIGIN`, 머리글 주석은 T012에서 지움 / 구현
- 2026-12-10 [리뷰 처리] 코드 리뷰 1회차(code-reviewer 서브에이전트, 5fb4f96..939f0d2) / 발견 사항 없음(CRITICAL 0, HIGH 0), 수용 시나리오 CB-US-3 1~5, CB-US-4 1~3 모두 "검증함". Q 1건: `frontend/proxy.ts`가 plan.md 3절 "API 호출 위치", 5절 소스 목록, `docs/architecture.md` 개요에 없고, proxy가 생겨 `page.tsx`의 `getMe()` 확인(T013, T020)이 다시 하는 확인이 됨 / 판단: 에스컬레이션. 문서 반영 여부와 `page.tsx` 확인을 남길지 PM에게 올림. 고칠 발견 사항이 없어 리뷰 종료 / 구현
- 2026-12-10 [상태 변경] 구현 완료 보고 / tasks.md 완료 정의 중 QA 통과와 사용자 확인을 뺀 항목을 체크. 증거는 위 체크포인트, T022 기록과 마지막 `scripts/check.sh` exit 0(Vitest 49 passed, E2E 24 passed). ADR-0009는 `TestGetMe_NotLoggedIn`의 만료된 세션 경우(401) / 구현
- 2026-12-10 [결정] PM / 구현 완료 보고와 함께 올라온 코드 리뷰 Q 2건 / 1. `frontend/proxy.ts`를 문서에 반영한다. plan.md 3절 "로그인한 회원의 가입, 로그인", "API 호출 위치", 5절 소스 목록과 `docs/architecture.md` 개요에 적음. 2. 페이지의 `getMe()` 확인은 지운다. proxy가 세션 쿠키가 있는 요청에서 렌더링 전에 같은 확인을 하고, 쿠키가 없으면 페이지 확인도 거짓이라 빠지는 경우가 없다. 같은 확인을 두 번 두지 않는다. tasks.md T013, T020 문구를 고치고 T028(미완료)을 더해 구현에 요청. 구현 완료 정의는 T028 뒤 다시 확인한다 / plan.md, tasks.md, docs/architecture.md / PM
- 2026-12-10 [상태 변경] ec20a7c 보고로 시작한 검증을 중단함. 그 보고에 PM 결정(T028)이 남아 있었고, 29b7214의 새 규칙(보고된 커밋의 worktree, 3100/8180, community_board_qa)을 따르기 위해서다. 원래 체크아웃에서 띄운 3000, 8080 서버를 내림. 최종 완료 보고 뒤 처음부터 검증한다 / QA
- 2026-12-10 [상태 변경] T028 완료 / `app/login/page.tsx`, `app/signup/page.tsx`의 `getMe()` 확인과 `redirect()`를 지움(PM 결정 2026-12-10). 가입 화면은 요청 시점 값이 없어져 Suspense도 뺌. `scripts/check.sh` exit 0(Vitest 49 passed, E2E 24 passed, 로그인 상태 `/login`, `/signup`의 HTTP 리다이렉트 E2E 포함). 남은 PM 결정 없음. 앞선 완료 보고(ec20a7c)는 결정이 남은 채 보낸 것이라 이번 보고로 대신한다 / 구현
- 2026-12-10 [이슈] 로그인 뒤 상세 복귀 시 조회수 2 증가 / 관련: CB-US-4 수용 시나리오 1, CB-US-2 수용 시나리오 1, CB-FR-010, plan.md 3절 "상세로 돌아갈 때의 조회수", qa-cases.md QC-013 / 재현(ccf7ffd, QA worktree 3100/8180, community_board_qa, quickstart 데이터와 회원 `minji@example.com`/`hiking2026`): 비로그인 새 브라우저에서 `/posts/1`을 열고 머리글 "로그인"을 눌러 로그인한다 / 기대: 로그인 뒤 복귀는 새 진입이라 조회수 +1(상세 열기와 합쳐 +2) / 실제: 복귀에서 +2(합쳐 +3). 복귀 때 `GET /posts/1?_rsc=…` RSC 요청이 2번 나가고 각각 조회수를 올림. 두 번 측정해 같음(3→4→4→6, 6→7→7→9). 상세 열기와 로그인 화면 이동은 정상 / 차단: 예. 상세 진입마다 조회수가 1 오르는 수용 시나리오(CB-US-2 1)와 다르게 동작한다 / QA
- 2026-12-10 [이슈] 가입, 로그인 화면의 링크 밑줄과 제목 줄 높이 / 관련: CB-D-011, 시안 Login, LoginError, LoginLocked, Signup, SignupFormat, SignupDup, qa-cases.md QC-029, QC-030 / 재현(ccf7ffd): 1280x900에서 `/login`, `/signup`과 시안을 나란히 연다 / 기대: 시안과 같은 시각 / 실제: 1. 카드 하단 "회원가입", "로그인"과 "로그인하러 가기" 링크에 시안은 밑줄이 있고(시안은 `a`에 `text-decoration`을 지정하지 않아 브라우저 기본 밑줄) 앱은 없음. 2. 제목("로그인", "회원가입") 줄 높이가 시안 38.4px(본문 기본 `line-height:1.6`을 물려받음), 앱 33.6px라 아래 요소가 4~6px 위에 있음. 앱 값은 `Tokens.dc.html`의 `--text-2xl--line-height: 1.4`와 같아 시안 화면과 토큰이 서로 다르다 / 차단: 아니오(수용 시나리오, 계약, 권한과 무관). 고칠지, 어느 쪽을 기준으로 볼지 PM 판단 요청 / QA
- 2026-12-10 [상태 변경] 기능 검증 1회차(ccf7ffd) / QC-001~QC-031 중 통과 28, 실패 3(QC-013 차단, QC-029와 QC-030 비차단), 미확인 0. 탐색 결과와 질문 1건(백엔드 중지 때 개발 오류 화면)은 qa-cases.md "탐색 결과". 차단 결함이 있어 통과가 아님 / QA
- 2026-12-10 [결정] PM / QA 검증 1회차 질문(백엔드를 내린 채 `/login`을 열면 머리글의 로그인 확인이 실패해 Next.js 개발 오류 화면) / 기대 동작으로 정함. 프로젝트 스펙과 시안에 화면 정의가 없어 이 기능 범위 밖이고, 게시글 열람의 서버 중지 화면 결정(2026-12-06)과 같다. Next.js 기본 오류 화면을 그대로 둔다 / plan.md 3절 "예상하지 못한 응답" / PM
- 2026-12-10 [에스컬레이션] QA 이슈(가입, 로그인 화면의 링크 밑줄과 제목 줄 높이, QC-029, QC-030) / 시안 화면과 시안 토큰, 다른 화면의 링크가 서로 달라 CB-D-011의 기준을 어느 쪽으로 읽을지 정해야 한다. 시안의 다른 링크는 모두 `text-decoration:none`이고 하단 링크만 지정이 없어 브라우저 기본 밑줄이 생겼다. 제목 줄 높이는 화면이 본문 기본 1.6을 물려받고 토큰은 `--text-2xl--line-height: 1.4`다. CB-D 해석이라 사용자에게 올림. PM 제안: 앱을 그대로 두고 토큰과 다른 링크를 기준으로 본다 / PM
