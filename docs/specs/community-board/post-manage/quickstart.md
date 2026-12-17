# 검증 가이드: 게시글 관리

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

- 게시글 셋을 넣습니다. 회원 셋을 가입한 뒤 실행합니다. 1번 글과 2번 글은 1번 회원이, 3번 글은 2번 회원이 썼고, 2번 글과 3번 글에는 2번 회원의 댓글이 3개씩 있습니다.

```bash
docker compose exec -T db psql -U community_board -d community_board_quickstart -c "INSERT INTO posts (author_id, title, body) VALUES (1, '북한산 백운대 후기', '첫 줄'), (1, '지울 글', '본문'), (2, '남의 글', '본문'); INSERT INTO comments (post_id, author_id, body) SELECT p, 2, '댓글 ' || n FROM generate_series(2, 3) p, generate_series(1, 3) n"
```

- 브라우저 창 넷을 씁니다(방문자, 1번 회원, 2번 회원, 관리자). 회원 창은 각 계정으로 로그인합니다. 창은 시크릿 창이나 다른 브라우저 프로필로 나눕니다.
- API를 `curl`로 직접 부를 때는 `-H 'Origin: http://localhost:3000'`을 붙입니다(`APP_ORIGIN` 기본값). 세션 쿠키는 회원 인증 quickstart의 `POST /sessions` 요청으로 얻습니다.

## 실행

서버는 검증 전용 DB로 띄웁니다.

```bash
cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board_quickstart go run ./cmd/server
```

```bash
cd frontend && npm run dev
```

- 접속: http://localhost:3000

## 시나리오별 검증

### CB-US-7 게시글 수정

참고: [데이터 모델](data-model.md) Post, [계약](../contracts/posts.yaml) `GET /posts/{postId}`, `PUT /posts/{postId}`, `GET /posts/{postId}/edit`

1. 1번 회원 창에서 목록의 "북한산 백운대 후기"를 눌러 상세를 열고 조회수를 봅니다. "수정"을 누릅니다.
   - 기대 결과: 상세 제목 오른쪽에 "수정", "삭제"가 보입니다. 수정 화면의 주소는 `/posts/1/edit`, 제목은 "글 수정", 입력창에 "북한산 백운대 후기"와 "첫 줄"이 채워져 있고 글자 수는 "10 / 50", "3 / 5,000"입니다. 버튼은 "취소"와 "저장"입니다.
   - DB: `docker compose exec -T db psql -U community_board -d community_board_quickstart -c "SELECT view_count FROM posts WHERE id = 1"` → 상세를 열 때 오른 값 그대로입니다(수정 화면은 조회수를 올리지 않습니다).
   - API: 1번 회원 쿠키로 `curl -s localhost:8080/posts/1/edit -H 'Cookie: __Host-session=<값>'` → `200`, `title`, `body`. 2번 회원 쿠키로 → `403`. 쿠키 없이 → `401`. `/posts/999/edit` → `404`.
2. 수정 화면에서 제목을 `북한산 백운대 후기 (수정)`, 내용에 줄바꿈과 `둘째 줄`을 더해 "저장"을 누릅니다. 이어서 브라우저의 뒤로 가기를 누릅니다.
   - 기대 결과: 주소가 `/posts/1`이고 바뀐 제목과 두 줄 내용, 본문 아래 "수정됨"과 "YYYY.MM.DD HH:MM" 형식의 수정 시각이 보입니다. 조회수는 수정 화면에 들어가기 전보다 1 많습니다. 뒤로 가기를 해도 수정 화면이나 수정 전 제목과 내용이 보이지 않습니다.
   - API: `curl -si -X PUT localhost:8080/posts/1 -H 'Origin: http://localhost:3000' -H 'Content-Type: application/json' -H 'Cookie: __Host-session=<1번 값>' -d '{"title":"  API 제목  ","body":"API 본문"}'` → `204`, DB의 제목은 `API 제목`(앞뒤 공백 지움). 같은 값으로 다시 보내도 `204`이고 `updated_at`이 바뀝니다.
3. 수정 화면에서 제목을 지우고, 내용에 띄어쓰기와 줄바꿈만 남겨 "저장"을 누릅니다. 다음으로 내용에 5,001자를 붙여 넣습니다.
   - 기대 결과: 저장되지 않고 폼 위의 "입력하지 않은 항목이 있어요. 표시된 항목을 확인해 주세요."와 두 칸 아래의 안내가 보이며, 제목 칸에 포커스가 있습니다(작성 화면과 같습니다). 5,001자는 5,000자까지만 남고 "내용은 5,000자까지 입력할 수 있어요. 더 이상 입력되지 않아요."가 보입니다. "취소"를 누르면 상세로 가고 아무것도 바뀌지 않습니다.
   - API: `-d '{"title":" ","body":"\n"}'` → `400`, `fields`에 `title`, `body`의 `invalid`. 2번 회원 쿠키로 → `403`(입력이 틀려도 403). `Origin` 없이 → `403`. 쿠키 없이 → `401`.
4. 2번 회원 창과 관리자 창에서 1번 글 상세를 엽니다. 이어서 두 창에서 `/posts/1/edit`을 주소창에 직접 엽니다.
   - 기대 결과: 2번 회원 창에는 "수정", "삭제"가 없고, 관리자 창에는 "삭제"만 있습니다. 수정 화면 주소를 직접 열면 두 창 모두 "찾을 수 없는 게시글" 화면입니다.
5. 방문자 창에서 1번 글 상세를 열고, `/posts/1/edit`을 주소창에 직접 엽니다. 1번 회원으로 로그인합니다.
   - 기대 결과: 상세에 버튼이 없습니다. 수정 화면 주소는 `/login?next=%2Fposts%2F1%2Fedit`로 바뀌고, 로그인하면 `/posts/1/edit`의 수정 화면으로 돌아옵니다(CB-FR-037).

### CB-US-8 게시글 삭제

참고: [데이터 모델](data-model.md) Post, Comment, AdminLog, [계약](../contracts/posts.yaml) `DELETE /posts/{postId}`

1. 1번 회원 창의 목록에서 "지울 글"을 눌러 상세를 열고 "삭제"를 누릅니다. 팝업에서 "취소"를 누르고, 다시 "삭제"를 눌러 Esc를 누릅니다.
   - 기대 결과: 팝업이 머리글을 포함한 화면 전체를 어둡게 덮고 가운데에 보입니다(CB-D-025). 제목 "게시글을 삭제할까요?", 설명 "이 글에 달린 댓글 3개도 함께 삭제돼요. 삭제한 뒤에는 되돌릴 수 없어요."이고 포커스는 "취소"에 있습니다. "취소"와 Esc는 팝업을 닫고 아무것도 지우지 않으며 포커스가 "삭제" 버튼으로 돌아옵니다.
   - 댓글 0개인 1번 글에서 같은 팝업을 열면 설명은 "삭제한 뒤에는 되돌릴 수 없어요."뿐입니다.
2. 다시 "삭제"를 눌러 팝업의 "삭제"를 누릅니다. 이어서 브라우저의 뒤로 가기를 누르고, `/posts/2`를 주소창에 직접 엽니다.
   - 기대 결과: 목록 첫 페이지(`/`)로 가고 "지울 글"이 없습니다. 뒤로 가기로 돌아간 화면에도 "지울 글"이 없습니다. `/posts/2`는 "찾을 수 없는 게시글" 화면입니다. 운영 로그는 남지 않습니다.
   - DB: `docker compose exec -T db psql -U community_board -d community_board_quickstart -c "SELECT id, deleted_at IS NOT NULL AS deleted FROM posts WHERE id = 2; SELECT count(*) FILTER (WHERE deleted_at IS NOT NULL) AS deleted, count(*) AS total FROM comments WHERE post_id = 2; SELECT count(*) FROM admin_logs"` → 게시글 행이 남아 있고 `deleted` `t`, 댓글 `3`과 `3`, 운영 로그 `0`(CB-FR-021, CB-FR-022, CB-D-024).
   - API: 같은 글을 다시 `curl -si -X DELETE localhost:8080/posts/2 -H 'Origin: http://localhost:3000' -H 'Cookie: __Host-session=<1번 값>'` → `404`. 쿠키 없이 → `401`. `Origin` 없이 → `403`.
3. 관리자 창의 목록에서 "남의 글"(2번 회원의 글)을 눌러 상세를 열고 "삭제"를 눌러 확정합니다.
   - 기대 결과: "수정" 없이 "삭제"만 보이고, 확정하면 목록으로 가며 "남의 글"이 없습니다.
4. 운영 로그를 봅니다.
   - DB: `docker compose exec -T db psql -U community_board -d community_board_quickstart -c "SELECT admin_id, action, post_id, comment_id FROM admin_logs"` → 관리자 ID 3, `delete_post`, 게시글 ID 3, `comment_id` 비어 있음 한 행. 관리자가 자기 글을 쓰고 지우면 행이 늘지 않습니다(CB-D-024).
5. 2번 회원 창에서 1번 글 상세를 엽니다.
   - 기대 결과: "삭제" 버튼이 없습니다.
   - API: 2번 회원 쿠키로 `curl -si -X DELETE localhost:8080/posts/1 -H 'Origin: http://localhost:3000' -H 'Cookie: __Host-session=<2번 값>'` → `403`이고 1번 글은 그대로입니다.

## 자동 검증

```bash
scripts/check.sh
```
