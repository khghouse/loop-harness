# 검증 가이드: 게시글 열람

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

- 데이터: 개발 DB를 비우고 회원 1명, 게시글 45개를 넣습니다. 45번째 글(가장 최신)은 조회수 10, 수정된 적 있음, 댓글 3개(그중 1개는 삭제됨)로 둡니다.

```bash
docker compose exec -T db psql -U community_board -d community_board <<'SQL'
TRUNCATE comments, posts, members RESTART IDENTITY CASCADE;
INSERT INTO members (email, nickname, password_hash) VALUES ('writer@example.com', '작성자1', 'x');
INSERT INTO posts (author_id, title, body, created_at)
  SELECT 1, '게시글 ' || n, '본문 ' || n, now() - (45 - n) * interval '1 hour' FROM generate_series(1, 45) n;
UPDATE posts SET view_count = 10, updated_at = now() WHERE id = 45;
INSERT INTO comments (post_id, author_id, body, deleted_at)
  VALUES (45, 1, '댓글1', NULL), (45, 1, '댓글2', NULL), (45, 1, '댓글3', now());
SQL
```

열 이름은 구현의 마이그레이션을 따릅니다. 다르면 마이그레이션에 맞춰 고칩니다.

## 실행

```bash
cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board go run ./cmd/server
```

```bash
cd frontend && npm run dev
```

## 시나리오

### CB-US-1 게시글 목록 열람

참고: [데이터 모델](data-model.md), [계약](../contracts/posts.yaml) `GET /posts`

1. 비로그인 상태로 첫 화면을 엽니다.
   - 명령: 브라우저에서 `http://localhost:3000/`, 또는 `curl -s 'localhost:8080/posts'`
   - 기대 결과: 20행이 보이고 첫 행이 번호 45 "게시글 45 [2]"입니다. 각 행에 번호, 제목, 댓글 수, 작성자 "작성자1", 작성일(`MM.DD`), 조회수가 있습니다. API 응답의 `totalPages`는 3입니다.
2. 하단에서 3을 누릅니다.
   - 명령: 브라우저에서 페이지 번호 3, 또는 `curl -s 'localhost:8080/posts?page=3'`
   - 기대 결과: 주소가 `/?page=3`이고, 번호 5부터 1까지 5행이 보입니다(41~45번째 게시글).
3. 게시글을 101개 이상(6페이지 이상)으로 늘리고 첫 화면을 엽니다.
   - 명령: 위 데이터 준비의 `generate_series(1, 45)`를 `generate_series(1, 120)`으로, `45 - n`을 `120 - n`으로 바꿔 다시 넣습니다.
   - 기대 결과: 하단에 1~5가 보이고 "이전 5페이지"는 비활성, "다음 5페이지"는 활성입니다. "다음 5페이지"를 누르면 6페이지로 가고 6만 보이며 "다음 5페이지"는 비활성입니다(전체 6페이지). 6페이지에서 "이전 5페이지"를 누르면 1페이지로 갑니다.
4. 범위를 벗어난 페이지를 요청합니다.
   - 명령: `curl -s -o /dev/null -w '%{http_code}' 'localhost:8080/posts?page=0'`
   - 기대 결과: `400`

### CB-US-2 게시글 상세 열람

참고: [데이터 모델](data-model.md), [계약](../contracts/posts.yaml) `GET /posts/{postId}`

데이터는 위 "준비"의 45개 상태로 되돌린 뒤 확인합니다.

1. 목록에서 번호 45 게시글을 누릅니다.
   - 명령: 브라우저에서 첫 행 제목, 또는 `curl -s 'localhost:8080/posts/45'`
   - 기대 결과: 주소가 `/posts/45`이고 제목 "게시글 45", 작성자 "작성자1", 작성일시(`YYYY.MM.DD HH:mm`), 본문 "본문 45", "조회 11"이 보입니다. 목록을 열기만 해서는 조회수가 오르지 않습니다.
2. 같은 상세를 다시 엽니다.
   - 기대 결과: "조회 12"
3. 수정된 게시글의 "수정됨"을 봅니다.
   - 기대 결과: 번호 45 상세에 "수정됨"과 수정 시각이 보이고, 번호 44 상세에는 없습니다.
4. 삭제된 게시글을 엽니다.
   - 명령: `docker compose exec -T db psql -U community_board -d community_board -c "UPDATE posts SET deleted_at = now() WHERE id = 44"` 뒤 `curl -s -o /dev/null -w '%{http_code}' 'localhost:8080/posts/44'`
   - 기대 결과: `404`. 브라우저의 `/posts/44`는 "게시글을 찾을 수 없어요" 화면(`DetailNotFound.dc.html`)이고, 목록에 번호 44가 없습니다.

## 자동 검증

```bash
scripts/check.sh
```
