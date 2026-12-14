# 검증 가이드: 게시글 작성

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

- 데이터: 개발 DB를 비웁니다. 회원은 아래 "실행" 뒤 화면에서 가입해 만듭니다.

```bash
docker compose exec -T db psql -U community_board -d community_board -c "TRUNCATE sessions, login_attempts, comments, posts, members RESTART IDENTITY CASCADE"
```

- API를 `curl`로 직접 부를 때는 `-H 'Origin: http://localhost:3000'`을 붙입니다(`APP_ORIGIN` 기본값).

## 실행

```bash
cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board go run ./cmd/server
```

```bash
cd frontend && npm run dev
```

Chromium 계열 브라우저로 `http://localhost:3000/signup`에서 이메일 `minji@example.com`, 닉네임 `푸른고래`, 비밀번호와 확인 `hiking2026`으로 가입합니다. 가입하면 로그인 상태입니다. 방문자 확인은 시크릿 창으로 합니다(로그아웃이 없습니다).

## 시나리오

### CB-US-5 게시글 작성

참고: [데이터 모델](data-model.md), [계약](../contracts/posts.yaml) `POST /posts`

1. 로그인한 창의 목록(`/`)에서 표 위 오른쪽의 "글쓰기"를 누르고, 제목 `  북한산 둘레길 후기  `(앞뒤 공백 포함), 내용 `첫 줄`, 줄바꿈, `둘째 줄`을 넣어 "등록"을 누릅니다.
   - 기대 결과: 주소가 `/posts/1`이 되고, 상세에 제목 "북한산 둘레길 후기"(앞뒤 공백 없음), 작성자 "푸른고래", 두 줄로 나뉜 본문, 조회 1이 보입니다. 뒤로 가기를 하면 작성 화면이 아니라 목록으로 갑니다. 머리글의 "COMMUNITY"로 목록을 열면 맨 위 행이 이 글입니다.
   - API: 받은 쿠키로 `curl -si -X POST localhost:8080/posts -H 'Origin: http://localhost:3000' -H 'Content-Type: application/json' -H 'Cookie: __Host-session=<값>' -d '{"title":"API로 쓴 글","body":"본문"}'` → `201`, 본문 `{"id":2}`. 쿠키를 얻으려면 회원 인증 quickstart의 `POST /sessions` 요청을 씁니다.
2. 작성 화면(`/posts/new`)에서 제목과 내용을 비운 채 "등록"을 누릅니다. 다음으로 제목만, 내용만 넣고 누릅니다. 다음으로 제목에 띄어쓰기만, 내용에 줄바꿈만 넣고 누릅니다.
   - 기대 결과: 폼 위에 "입력하지 않은 항목이 있어요. 표시된 항목을 확인해 주세요.", 빈 칸 아래에 "제목을 입력해 주세요." 또는 "내용을 입력해 주세요."가 보이고 그 칸의 테두리가 오류 색입니다. 포커스는 첫 번째 빈 칸(제목, 내용 순)에 있습니다. 주소는 `/posts/new` 그대로이고 목록의 글 수가 늘지 않습니다(`WriteError.dc.html`). 공백만 넣은 칸도 빈 칸입니다(CB-D-022).
   - API: 같은 쿠키로 `-d '{"title":" ","body":""}'` → `400`, `fields`에 `{"field":"title","reason":"invalid"}`와 `{"field":"body","reason":"invalid"}`. 제목 51자 → `400`, `title` `invalid`.
3. 제목에 51자, 내용에 5,001자를 붙여 넣습니다. 내용에는 코드 포인트 하나인 이모지(`🏔`, U+1F3D4)가 섞인 글도 넣어 봅니다.
   - 기대 결과: 제목은 50자, 내용은 5,000자까지만 남고, 글자 수가 "50 / 50", "5,000 / 5,000"으로 주의 색이 되며, "제목은 50자까지 입력할 수 있어요.", "내용은 5,000자까지 입력할 수 있어요. 더 이상 입력되지 않아요."가 보입니다(`WriteMax.dc.html`). 더 입력해도 늘지 않습니다. 이모지 `🏔` 하나는 1자로 셉니다(이형 선택자 U+FE0F가 붙은 `🏔️`처럼 코드 포인트가 둘 이상인 이모지는 그 수만큼 셉니다). 이 상태로 "등록"하면 새 글의 상세로 이동하고, 상세의 제목이 50자입니다.
4. 빈 작성 화면에서 내용을 한 글자씩 입력하고 지웁니다. 제목도 같이 해 봅니다.
   - 기대 결과: 내용 아래 "0 / 5,000"이 입력할 때마다 바로 바뀝니다. 제목 아래 "0 / 50"도 같습니다.
5. 제목과 내용을 입력하다가 "취소"를 누릅니다.
   - 기대 결과: 목록(`/`)으로 가고, 목록의 글 수가 그대로입니다. 다시 "글쓰기"를 누르면 빈 작성 화면입니다.
6. 시크릿 창(방문자)의 목록에서 "글쓰기"를 누릅니다. 주소창에 `/posts/new`를 직접 넣어도 봅니다.
   - 기대 결과: 둘 다 주소가 `/login?next=%2Fposts%2Fnew`인 로그인 화면입니다.
   - API: 쿠키 없이 `POST /posts` → `401`. `Origin` 없이 → `403`.

### CB-US-4 로그인, 수용 시나리오 4 (CB-D-017)

1. CB-US-5의 6에 이어 로그인 화면에서 `minji@example.com` / `hiking2026`으로 로그인합니다.
   - 기대 결과: 주소가 `/posts/new`인 빈 작성 화면이 열리고 머리글에 "푸른고래 님"이 보입니다.

## 자동 검증

```bash
scripts/check.sh
```
