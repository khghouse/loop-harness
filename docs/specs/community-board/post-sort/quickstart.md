# 검증 가이드: 게시글 정렬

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

- 회원 하나와 게시글 다섯을 넣습니다. 정렬은 로그인이 필요 없어 비밀번호 해시는 임의 문자열입니다. 작성 시각은 1번 글이 가장 오래되고 5번 글이 가장 최근입니다.

| 번호 | 제목 | 조회수 | 댓글(삭제되지 않음) | 삭제된 댓글 |
|---|---|---|---|---|
| 1 | 모임 공지 | 50 | 1 | 0 |
| 2 | 장비 추천 | 10 | 3 | 0 |
| 3 | 모임 후기 | 30 | 0 | 5 |
| 4 | 일정 안내 | 30 | 2 | 0 |
| 5 | 새 글 | 0 | 0 | 0 |

```bash
docker compose exec -T db psql -U community_board -d community_board_quickstart -c "INSERT INTO members (email, nickname, password_hash) VALUES ('whale@example.com', '푸른고래', 'x'); INSERT INTO posts (author_id, title, body, view_count, created_at) VALUES (1, '모임 공지', '본문', 50, '2026-11-01'), (1, '장비 추천', '본문', 10, '2026-11-02'), (1, '모임 후기', '본문', 30, '2026-11-03'), (1, '일정 안내', '본문', 30, '2026-11-04'), (1, '새 글', '본문', 0, '2026-11-05'); INSERT INTO comments (post_id, author_id, body) SELECT p, 1, '댓글' FROM unnest(ARRAY[1,2,2,2,4,4]) p; INSERT INTO comments (post_id, author_id, body, deleted_at) SELECT 3, 1, '지운 댓글', now() FROM generate_series(1, 5)"
```

## 실행

서버는 검증 전용 DB로 띄웁니다.

```bash
cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board_quickstart go run ./cmd/server
```

```bash
cd frontend && npm run dev
```

- 접속: http://localhost:3000

## 시나리오

### CB-US-11 게시글 정렬

참고: [데이터 모델](data-model.md) 정렬 조건, [계약](../contracts/posts.yaml) `GET /posts`

1. 로그인하지 않은 채 첫 화면을 엽니다.
   - 기대 결과: 검색창 아래 왼쪽에 정렬 줄(최신순, 조회순, 댓글순)이, 같은 줄 오른쪽에 글쓰기 버튼이 있습니다. "최신순"이 선택되어 있고 순서는 5, 4, 3, 2, 1번입니다.
   - API: `curl -s 'localhost:8080/posts'`와 `curl -s 'localhost:8080/posts?sort=latest'` → 둘 다 `items`의 `id`가 5, 4, 3, 2, 1.
2. "조회순"을 누릅니다.
   - 기대 결과: 주소가 `/?sort=views`이고 "조회순"이 선택되어 있습니다. 순서는 1(50), 4(30), 3(30), 2(10), 5(0)번입니다. 조회수가 같은 4번과 3번은 최근 글인 4번이 먼저입니다.
3. "댓글순"을 누릅니다.
   - 기대 결과: 주소가 `/?sort=comments`입니다. 순서는 2(3개), 4(2개), 1(1개), 5, 3번입니다. 3번은 삭제된 댓글만 있어 0개로 셉니다. 댓글 수가 같은 5번과 3번은 최근 글인 5번이 먼저입니다.
   - API: `curl -si 'localhost:8080/posts?sort=popular'`, `curl -si 'localhost:8080/posts?sort='` → 둘 다 `400`.
4. 댓글순인 채 조건 "제목"으로 `모임`을 검색합니다. 이어서 "최신순"을 누릅니다.
   - 기대 결과: 검색 결과 주소에 `sort=comments`, `field=title`, `q`가 있고 순서는 1, 3번입니다. "댓글순"이 선택되어 있습니다. "최신순"을 누르면 같은 검색 그대로 3, 1번이고 주소에 `sort`가 없습니다.
5. 페이지 이동을 봅니다. 게시글 25개를 더 넣고(아래 명령), 첫 화면에서 "댓글순"을 누른 뒤 "2페이지"를 누릅니다. 이어서 주소의 `page`를 `9`로 바꿔 열고 "첫 페이지로"를 누릅니다.

```bash
docker compose exec -T db psql -U community_board -d community_board_quickstart -c "INSERT INTO posts (author_id, title, body, created_at) SELECT 1, '추가 글 ' || n, '본문', '2026-10-01'::timestamptz + n * interval '1 hour' FROM generate_series(1, 25) n"
```

   - 기대 결과: 2페이지 주소에 `sort=comments`와 `page=2`가 있고 "댓글순"이 선택되어 있습니다. 1페이지는 2, 4, 1, 5, 3번과 "추가 글 25"부터 "추가 글 11"까지이고, 2페이지는 "추가 글 10"부터 "추가 글 1"까지 10개입니다. 9페이지에서 "첫 페이지로"는 `/?sort=comments`로 갑니다.
6. 조회순인 채 조건 "제목"으로 `없는말`을 검색하고 "전체 목록 보기"를 누릅니다.
   - 기대 결과: 검색 결과 없음 화면에도 정렬 줄이 있고 "조회순"이 선택되어 있습니다. "전체 목록 보기"는 `/?sort=views`의 전체 목록입니다(CB-D-029).
7. 댓글순 목록에서 글 하나를 열고 "목록으로"를 누릅니다. 다시 "댓글순"을 눌러 글을 열고 브라우저의 뒤로 가기를 누릅니다. 다시 "댓글순"을 누른 뒤 머리글 "COMMUNITY"를 누릅니다.
   - 기대 결과: "목록으로"와 "COMMUNITY"는 `/`의 최신순 목록입니다. 뒤로 가기는 댓글순 목록이고 "댓글순"이 선택되어 있습니다(CB-D-029).
8. 회원으로 가입하고 로그인한 뒤, "댓글순"을 누르고 "글쓰기"로 글을 등록합니다. 새 글 상세에서 브라우저의 뒤로 가기를 누르고, 이어서 "최신순"을 누릅니다.
   - 기대 결과: 뒤로 가기는 `/?sort=comments`의 댓글순 목록이고, 댓글이 없는 새 글은 맨 위가 아닙니다. "최신순"을 누르면 새 글이 맨 위입니다(CB-D-029, CB-US-5 시나리오 1).
9. 로그아웃한 상태(브라우저의 쿠키 삭제 등)에서 "댓글순"을 누르고 머리글 "로그인"으로 8에서 만든 회원으로 로그인합니다. 다음으로 주소의 `page`를 `9`로 바꿔 엽니다.
   - 기대 결과: 로그인 뒤 `/?sort=comments`의 댓글순 목록입니다(CB-D-029). 9페이지 화면에도 정렬 줄이 있고 "댓글순"이 선택되어 있습니다.
10. 주소에 직접 `/?sort=popular`, `/?sort=views&sort=comments`를 엽니다.
   - 기대 결과: 둘 다 최신순 목록이고 "최신순"이 선택되어 있습니다(plan.md 3절 "화면이 주소를 읽는 법").

## 자동 검증

```bash
scripts/check.sh
```
