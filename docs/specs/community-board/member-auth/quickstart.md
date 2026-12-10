# 검증 가이드: 회원 인증

<!-- 직접 실행해 기능이 동작하는지 확인하는 문서입니다. 데이터 모델과 계약은 다시 쓰지 않고 링크합니다. 구현 코드는 넣지 않습니다. -->

## 준비

- 필요한 것: AGENTS.md "검증 명령"의 준비물(Docker 데몬, Go, Node.js, Playwright 브라우저)
- 준비 명령: DB를 띄우고 개발 DB에 마이그레이션을 적용합니다.

```bash
docker compose up -d --wait
```

```bash
cd backend && go tool -modfile=tools.mod goose -dir db/migrations postgres "postgres://community_board:community_board@localhost:5432/community_board" up
```

- 데이터: 개발 DB를 비우고, 상세 복귀 확인용 게시글 하나를 쓴 회원을 넣습니다. 이 회원은 비밀번호를 모르는 임의 해시라 로그인에 쓰지 않습니다.

```bash
docker compose exec -T db psql -U community_board -d community_board <<'SQL'
TRUNCATE sessions, login_attempts, comments, posts, members RESTART IDENTITY CASCADE;
INSERT INTO members (email, nickname, password_hash) VALUES ('writer@example.com', '작성자1', 'x');
INSERT INTO posts (author_id, title, body) VALUES (1, '게시글 1', '본문 1');
SQL
```

테이블과 열 이름은 구현의 마이그레이션을 따릅니다. 다르면 마이그레이션에 맞춰 고칩니다.

- API를 `curl`로 직접 부를 때는 `-H 'Origin: http://localhost:3000'`을 붙입니다(`APP_ORIGIN` 기본값, plan.md 3절 "CSRF").

## 실행

```bash
cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board go run ./cmd/server
```

```bash
cd frontend && npm run dev
```

## 시나리오

### CB-US-3 회원가입

참고: [데이터 모델](data-model.md), [계약](../contracts/members.yaml) `POST /members`, `GET /members/me`

1. 방문자로 머리글의 "회원가입"을 눌러 이메일 `minji@example.com`, 닉네임 `푸른고래`, 비밀번호와 확인 `hiking2026`으로 가입합니다.
   - 기대 결과: 목록(`/`)에 도착하고 머리글에 "푸른고래 님"이 보이며 "로그인", "회원가입" 링크는 없습니다.
   - API: `curl -si -X POST localhost:8080/members -H 'Origin: http://localhost:3000' -H 'Content-Type: application/json' -d '{"email":"minji2@example.com","nickname":"푸른고래2","password":"hiking2026","passwordConfirm":"hiking2026"}'` → `201`, `Set-Cookie`가 `__Host-session=`으로 시작하고 `Path=/`, `Max-Age=86400`, `Secure`, `HttpOnly`, `SameSite=Lax` 속성을 가집니다(순서는 상관없습니다), 본문에 `nickname`
   - DB: `members.password_hash`가 `$argon2id$`로 시작합니다.
2. 로그인하지 않은 다른 브라우저 창(시크릿 창)에서 같은 이메일, 다른 닉네임으로 가입합니다. 다시 같은 닉네임, 다른 이메일로 가입합니다.
   - 기대 결과: 각각 이메일 칸 아래 "이미 가입된 이메일이에요. 가입한 적이 있다면 로그인해 주세요."와 "로그인하러 가기", 닉네임 칸 아래 "이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요."가 보이고 가입되지 않습니다(`SignupDup.dc.html`). 이메일을 `MINJI@example.com`으로 바꿔도 중복입니다.
   - API: 같은 요청을 다시 보내면 `409`, 본문 `fields`에 `{"field":"email","reason":"duplicate"}`와 `{"field":"nickname","reason":"duplicate"}`
3. 비밀번호 `hiking2026`, 확인 `hiking2027`로 가입합니다.
   - 기대 결과: 비밀번호 확인 칸 아래 "비밀번호가 일치하지 않아요. 다시 확인해 주세요."가 보이고 가입되지 않습니다.
4. 닉네임 `별`(1자), 다음으로 `가나다라마바사아자차카타파`(13자)로 가입합니다.
   - 기대 결과: 닉네임 칸 아래 "닉네임은 2~12자로 입력해 주세요."가 보이고 가입되지 않습니다.
5. 비밀번호 `abcdefg`(7자), 다음으로 `abcdefgh`(영문만)로 가입합니다.
   - 기대 결과: 비밀번호 칸 아래 "영문과 숫자를 모두 넣어 8자 이상으로 만들어 주세요."가 보이고 가입되지 않습니다. `abcd123!`(특수문자 포함)는 가입됩니다(CB-D-018).
6. 이메일 `minji.park@example`로 가입합니다.
   - 기대 결과: 이메일 칸 아래 "올바른 이메일 형식이 아니에요. 예: name@example.com"이 보입니다. 3~6의 틀린 값을 한 번에 넣으면 네 칸의 오류가 함께 보입니다(`SignupFormat.dc.html`).
7. 1에서 가입한 브라우저로 `/signup`, `/login`을 엽니다.
   - 기대 결과: 목록(`/`)으로 갑니다.

### CB-US-4 로그인

참고: [데이터 모델](data-model.md), [계약](../contracts/sessions.yaml) `POST /sessions`

CB-US-3의 1에서 만든 `minji@example.com` / `hiking2026` 회원을 씁니다. 로그인할 때마다 시크릿 창을 새로 엽니다(로그아웃이 없습니다).

1. 방문자로 `/posts/1`을 보다가 머리글의 "로그인"을 누르고 올바른 이메일과 비밀번호로 로그인합니다.
   - 기대 결과: 로그인 화면 주소가 `/login?next=%2Fposts%2F1`이고, 로그인하면 `/posts/1`로 돌아가며 머리글에 "푸른고래 님"이 보입니다.
   - API: `curl -si -X POST localhost:8080/sessions -H 'Origin: http://localhost:3000' -H 'Content-Type: application/json' -d '{"email":"minji@example.com","password":"hiking2026"}'` → `201`과 `Set-Cookie`. 받은 쿠키로 `curl -s localhost:8080/members/me -H 'Cookie: __Host-session=<값>'` → `200`, `"nickname":"푸른고래"`. 쿠키 없이는 `401`.
2. 틀린 비밀번호 `wrongpass1`로 로그인합니다.
   - 기대 결과: "이메일 또는 비밀번호가 올바르지 않아요. 5회 연속으로 틀리면 10분 동안 로그인할 수 없어요. (남은 횟수 4회)"가 보이고 로그인되지 않습니다. 가입하지 않은 이메일로 해도 같은 문구입니다.
   - API: `401`, `"remainingAttempts":4`
3. 같은 이메일로 틀린 비밀번호를 네 번 더 넣습니다(모두 5번). 그 뒤 올바른 비밀번호로 로그인합니다.
   - 기대 결과: 남은 횟수가 3, 2, 1로 줄고, 5번째에 "로그인이 잠시 제한되었어요"와 해제 시각(`HH:mm`), "남은 시간 M분 S초"가 보이며 로그인 버튼이 비활성입니다(`LoginLocked.dc.html`). 올바른 비밀번호로도 로그인되지 않습니다.
   - API: 5번째와 그 뒤의 올바른 비밀번호 요청 모두 `429`, `lockedUntil`이 5번째 실패에서 10분 뒤
   - 잠금 해제 확인: `docker compose exec -T db psql -U community_board -d community_board -c "UPDATE login_attempts SET locked_until = now() - interval '1 second'"` 뒤 올바른 비밀번호로 로그인하면 됩니다.
4. (CB-D-017) 글쓰기 버튼에서 로그인해 작성 화면으로 가는 확인은 CB-US-5 기능에서 합니다. 이 기능에서는 `/login?next=%2Fposts%2F1`처럼 `next`로 돌아가는 것(1)과, 안전하지 않은 `next`(`//example.com`, `https://example.com`)에서 목록(`/`)으로 가는 것을 확인합니다.

## 자동 검증

```bash
scripts/check.sh
```
