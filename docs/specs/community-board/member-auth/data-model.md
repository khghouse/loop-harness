# 데이터 모델: 회원 인증

<!-- 필드 제약의 원본은 이 파일입니다. 다른 문서는 제약을 다시 쓰지 않고 `data-model.md`의 `<엔티티>.<필드>`로 가리킵니다. -->

`members` 테이블은 게시글 열람 기능이 만들었습니다(`../post-reading/data-model.md` Member). 이 기능은 회원가입에서 쓰는 필드의 값 규칙을 정하고, 세션과 로그인 실패 기록 테이블을 새로 만듭니다.

## Member (회원, `members`)

서비스에 가입한 사용자. 프로젝트 스펙 핵심 엔티티 "회원". 테이블의 필드와 기존 제약은 `../post-reading/data-model.md` Member를 따르고, 이 기능에서 아래 규칙을 더합니다.

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| email | text | 필수, 고유. 앞뒤 공백을 지우고 소문자로 바꿔 저장하고 비교합니다. 형식: 공백 없이 `@`가 하나이고, `@` 앞이 비어 있지 않으며, `@` 뒤는 점(`.`)으로 나뉜 비어 있지 않은 부분이 둘 이상입니다(예: `name@example.com`은 맞고 `name@example`은 틀림, 시안 `SignupFormat.dc.html`). 100자 이하 | CB-FR-027, CB-FR-028, CB-FR-031, CB-D-019, CB-D-020 |
| nickname | text | 필수, 고유. 앞뒤 공백을 지운 뒤 2~12자(글자 수, `char_length`). 비교는 대소문자를 구분합니다 | CB-FR-029, CB-FR-031 |
| passwordHash | text | 필수. Argon2id PHC 문자열(docs ADR-0008) | CB-FR-027, docs ADR-0008 |
| role | text | 가입하면 `member`. `admin`은 운영 측 절차로 만듭니다(프로젝트 스펙 가정) | CB-D-004 |

- 널 문자: email과 nickname에 널 문자(U+0000)가 있으면 받지 않습니다. PostgreSQL의 `text`가 담지 못합니다. 가입 화면의 두 입력창은 널 문자를 뺍니다.

### 입력값 규칙

저장하지 않지만 가입 요청에서 검사하는 값입니다.

| 값 | 규칙 | 근거 |
|---|---|---|
| password | 8자 이상(글자 수). 영문(`A-Z`, `a-z`) 1자 이상과 숫자(`0-9`) 1자 이상을 포함합니다. 다른 문자도 쓸 수 있습니다. 앞뒤 공백을 지우지 않습니다 | CB-FR-030, CB-D-018 |
| passwordConfirm | password와 정확히 같습니다 | CB-FR-032 |

### 관계

- Session과 1:N — 회원 한 명이 세션을 여럿 가질 수 있습니다(여러 브라우저)

## Session (세션, `sessions`)

로그인 상태. docs ADR-0003의 서버 세션.

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| tokenHash | bytea | 필수, 기본 키. 세션 ID의 SHA-256. 세션 ID 자체는 저장하지 않습니다 | docs ADR-0003 |
| memberId | bigint | 필수, Member.id 참조 | docs ADR-0003 |
| createdAt | timestamptz | 필수, 기본 현재 시각 | docs ADR-0009 |
| expiresAt | timestamptz | 필수. createdAt + 24시간. 연장하지 않습니다 | docs ADR-0009 |

- 세션 ID: `crypto/rand`의 32바이트를 base64url(패딩 없음)로 바꾼 문자열. 쿠키 `__Host-session`의 값입니다(docs ADR-0003).
- 유효한 세션: tokenHash가 같은 행이 있고 expiresAt이 현재 시각보다 뒤입니다. 그 밖에는 로그인하지 않은 것입니다.

### 상태 전이

| 현재 상태 | 이벤트 | 다음 상태 | 근거 |
|---|---|---|---|
| (없음) | 가입 성공, 로그인 성공 | 유효 | CB-FR-033, CB-FR-034 |
| 유효 | expiresAt 지남 | 만료. 행은 지우지 않습니다 | docs ADR-0009 |

## LoginAttempt (로그인 실패 기록, `login_attempts`)

이메일별 연속 실패 횟수와 잠금. 프로젝트 스펙 가정 "로그인 연속 실패 횟수와 잠금은 계정(이메일) 단위로 센다".

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| email | text | 필수, 기본 키. Member.email과 같은 방식으로 정규화한 값. 가입되지 않은 이메일도 셉니다 | CB-FR-036, 프로젝트 스펙 가정 |
| failedCount | integer | 필수, 0~4, 기본 0. 잠기기 전까지의 연속 실패 횟수 | CB-FR-036 |
| lockedUntil | timestamptz | 선택. 값이 현재 시각보다 뒤면 잠김 | CB-FR-036 |

### 상태 전이

"정상"은 lockedUntil이 없거나 지난 상태입니다.

| 현재 상태 | 이벤트 | 다음 상태 | 근거 |
|---|---|---|---|
| 정상, failedCount n(0~3) | 로그인 실패 | 정상, failedCount n+1. 남은 횟수 4−n | CB-FR-034, CB-FR-036 |
| 정상, failedCount 4 | 로그인 실패 | 잠김. lockedUntil = 현재 + 10분, failedCount 0 | CB-FR-036 |
| 정상 | 로그인 성공 | 정상, failedCount 0 | CB-FR-036 "연속" |
| 잠김 | 로그인 시도(비밀번호가 맞아도) | 잠김. 횟수와 lockedUntil을 바꾸지 않습니다 | CB-US-4 시나리오 3 |
| 잠김 | lockedUntil 지남 | 정상, failedCount 0 | CB-FR-036 |

- 이메일이나 비밀번호가 비어 있거나 이메일에 널 문자(U+0000)가 있는 요청(400)은 시도로 세지 않습니다. 이메일은 정규화(앞뒤 공백 제거) 뒤의 값으로 비어 있는지 봅니다. 공백만 있는 이메일도 400입니다. 비밀번호는 정규화하지 않으므로 공백만 있는 비밀번호는 비어 있지 않습니다.
- 동시에 실패한 요청이 횟수를 빠뜨리지 않도록 한 SQL 문으로 읽고 고칩니다.

## 파생 값

| 값 | 정의 | 근거 |
|---|---|---|
| 남은 횟수 | 실패 뒤 4 − (이번 실패 전 failedCount). 1~4. 계약 `Error.remainingAttempts` | CB-FR-036, 시안 `LoginError.dc.html` |
| 잠금 해제 시각 | LoginAttempt.lockedUntil. 계약 `Error.lockedUntil` | CB-FR-036, 시안 `LoginLocked.dc.html` |
