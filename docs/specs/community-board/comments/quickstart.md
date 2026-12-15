# 검증 가이드: 댓글

<!-- 직접 실행해 기능이 동작하는지 확인하는 문서입니다. 데이터 모델과 계약은 다시 쓰지 않고 링크합니다. 구현 코드는 넣지 않습니다. -->

## 준비

- 필요한 것: AGENTS.md "검증 명령"의 준비물(Docker 데몬, Go, Node.js, Playwright 브라우저)
- 준비 명령: DB를 띄웁니다.

```bash
docker compose up -d --wait
```

- 데이터: 개발 DB를 비우지 않습니다. 검증 전용 DB `community_board_quickstart`가 없으면 만들고, 마이그레이션한 뒤 비우고 데이터를 넣습니다. QA는 이 DB 대신 QA DB를 씁니다(`harness/roles/qa.md`).

```bash
docker compose exec -T db createdb -U community_board community_board_quickstart
```

```bash
cd backend && go tool -modfile=tools.mod goose -dir db/migrations postgres "postgres://community_board:community_board@localhost:5432/community_board_quickstart" up
```

```bash
docker compose exec -T db psql -U community_board -d community_board_quickstart -c "TRUNCATE admin_logs, sessions, login_attempts, comments, posts, members RESTART IDENTITY CASCADE"
```

- 회원 셋은 아래 "실행" 뒤 화면에서 가입해 만듭니다. 모두 비밀번호와 확인 `hiking2026`입니다.
  - 1번 `minji@example.com` / `푸른고래`
  - 2번 `junho@example.com` / `커피한잔`
  - 3번 `admin@example.com` / `운영자`. 가입한 뒤 관리자로 바꿉니다(관리자는 운영 측 절차로 만듭니다, 프로젝트 스펙 가정).

```bash
docker compose exec -T db psql -U community_board -d community_board_quickstart -c "UPDATE members SET role = 'admin' WHERE email = 'admin@example.com'"
```

- 게시글 하나(1번 회원이 작성)와 댓글 30개(2번 회원이 작성, 1분 간격)를 넣습니다. 회원 셋을 가입한 뒤 실행합니다.

```bash
docker compose exec -T db psql -U community_board -d community_board_quickstart -c "INSERT INTO posts (author_id, title, body) VALUES (1, '북한산 백운대 후기', '본문'), (1, '댓글 없는 글', '본문'); INSERT INTO comments (post_id, author_id, body, created_at) SELECT 1, 2, '댓글 ' || n, now() - interval '1 day' + n * interval '1 minute' FROM generate_series(1, 30) n"
```

- API를 `curl`로 직접 부를 때는 `-H 'Origin: http://localhost:3000'`을 붙입니다(`APP_ORIGIN` 기본값). 세션 쿠키는 회원 인증 quickstart의 `POST /sessions` 요청으로 얻습니다.

## 실행

서버는 검증 전용 DB로 띄웁니다.

```bash
cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board_quickstart go run ./cmd/server
```

```bash
cd frontend && npm run dev
```

Chromium 계열 브라우저 창 셋을 씁니다. 일반 창은 1번 회원, 다른 프로필 창은 3번 관리자로 로그인합니다. 방문자 확인은 시크릿 창으로 합니다(로그아웃이 없습니다). 2번 회원은 필요할 때 시크릿 창에서 로그인합니다.

## 시나리오

### CB-US-6 댓글 작성과 열람

참고: [데이터 모델](data-model.md) Comment, [계약](../contracts/comments.yaml) `GET`, `POST /posts/{postId}/comments`

1. 방문자 창에서 `/posts/1`을 엽니다.
   - 기대 결과: 본문 아래 "댓글 30"과 댓글 30개가 페이지 나눔 없이 "댓글 1"부터 "댓글 30"까지 오래된 순(위에서 아래)으로 보입니다. 댓글마다 작성자 "커피한잔"과 "YYYY.MM.DD HH:MM" 형식의 시각이 있고 삭제 버튼은 없습니다.
   - API: `curl -s localhost:8080/posts/1/comments` → `200`, `items` 30개, 모두 `canDelete` `false`. `/posts/999/comments` → `404`.
2. 1번 회원 창에서 `/posts/1`을 열고 입력창에 `저도 다녀왔어요`, 줄바꿈, `주차는 어디에 하셨나요?`를 넣어 "등록"을 누릅니다.
   - 기대 결과: 목록 맨 아래에 "푸른고래"의 두 줄 댓글이 보이고 제목이 "댓글 31"이 됩니다. 입력창은 비고 "0 / 500"입니다. 조회수는 등록 전과 같습니다(상세를 다시 읽지 않습니다). 그 댓글에만 삭제 버튼이 있습니다. "목록으로"를 누르면 1번 글 제목 옆이 `[31]`입니다.
   - API: 쿠키로 `curl -si -X POST localhost:8080/posts/1/comments -H 'Origin: http://localhost:3000' -H 'Content-Type: application/json' -H 'Cookie: __Host-session=<값>' -d '{"body":"API로 쓴 댓글"}'` → `201`, `items` 32개, 마지막이 이 댓글이고 `canDelete` `true`.
3. 1번 회원 창에서 입력창을 비운 채, 다음으로 띄어쓰기와 줄바꿈만 넣고 "등록"을 누릅니다. 다음으로 501자를 붙여 넣습니다.
   - 기대 결과: 빈 입력과 공백만 넣은 입력은 등록되지 않고 댓글 수가 그대로이며 입력창에 포커스가 있습니다(CB-D-023). 501자는 500자까지만 남고 글자 수가 "500 / 500"입니다. 그 상태로 "등록"하면 등록됩니다.
   - API: `-d '{"body":"  \n "}'` → `400`, `fields`에 `{"field":"body","reason":"invalid"}`. 501자 → `400`. 쿠키 없이 → `401`. `Origin` 없이 → `403`.
4. 2번 글(`/posts/2`)을 방문자 창에서 엽니다.
   - 기대 결과: "댓글 0"과 입력 자리만 보이고 빈 목록은 없습니다.
5. 방문자 창의 `/posts/1`에서 입력창 자리의 "댓글을 쓰려면 로그인해 주세요. 누르면 로그인 화면으로 이동해요."를 누릅니다. 돌아와서 "등록"도 누릅니다.
   - 기대 결과: 둘 다 주소가 `/login?next=%2Fposts%2F1`인 로그인 화면입니다. 2번 회원으로 로그인하면 `/posts/1`로 돌아오고 입력창이 보입니다.

### CB-US-9 댓글 삭제

참고: [데이터 모델](data-model.md) Comment, AdminLog, [계약](../contracts/comments.yaml) `DELETE /comments/{commentId}`

1. 1번 회원 창의 `/posts/1`에서 자기 댓글의 "삭제"를 누릅니다. 팝업에서 "취소"를 누르고, 다시 "삭제"를 눌러 팝업의 "삭제"를 누릅니다.
   - 기대 결과: 팝업 제목 "댓글을 삭제할까요?", 설명 "삭제한 댓글은 되돌릴 수 없어요."가 보이고 포커스는 "취소"에 있습니다. "취소"는 아무것도 지우지 않습니다. 확정하면 그 댓글이 사라지고 댓글 수가 1 줄어듭니다. 조회수는 그대로입니다. 운영 로그는 남지 않습니다.
   - DB: `docker compose exec -T db psql -U community_board -d community_board_quickstart -c "SELECT body, deleted_at IS NOT NULL AS deleted FROM comments WHERE author_id = 1 ORDER BY id"` → 지운 댓글(본문으로 찾습니다)의 행이 남아 있고 `deleted` `t`, 나머지는 `f`(CB-FR-040).
2. 1번 회원 창에서 2번 회원("커피한잔")의 댓글을 봅니다.
   - 기대 결과: 삭제 버튼이 없습니다.
   - API: 1번 회원 쿠키로 `curl -si -X DELETE localhost:8080/comments/1 -H 'Origin: http://localhost:3000' -H 'Cookie: __Host-session=<값>'` → `403`. 이미 삭제한 댓글이나 없는 댓글 → `404`. 쿠키 없이 → `401`.
3. 관리자 창의 `/posts/1`에서 "커피한잔"의 댓글 하나를 "삭제"하고 팝업에서 확정합니다.
   - 기대 결과: 모든 댓글에 삭제 버튼이 보이고, 확정하면 그 댓글이 사라지고 댓글 수가 1 줄어듭니다.
   - DB: `docker compose exec -T db psql -U community_board -d community_board_quickstart -c "SELECT admin_id, action, comment_id FROM admin_logs"` → 관리자 ID 3, `delete_comment`, 지운 댓글 ID 한 행. 관리자가 자기 댓글을 쓰고 지우면 행이 늘지 않습니다(CB-D-024).

## 자동 검증

```bash
scripts/check.sh
```
