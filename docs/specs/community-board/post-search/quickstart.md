# 검증 가이드: 게시글 검색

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

- 회원 넷과 게시글 열을 넣습니다. 검색은 로그인이 필요 없어 비밀번호 해시는 임의 문자열입니다.
  - 1번 회원 `푸른고래`: "주말 모임 공지", "Hiking 모임 후기", "북한산 일정"(내용에만 "모임")
  - 2번 회원 `고래사냥`: "장비 추천"
  - 3번 회원 `산바람`: "100% 완주", "등산화 끈"(내용 "끈_묶는 법"), "삭제된 모임 글"(삭제됨)
  - 4번 회원 `들꽃`: "1000미터 고지", "끈x 매듭", "역슬래시 \ 표기". 검색어의 `%`, `_`, `\`를 패턴으로 해석하면 잘못 맞는 글입니다

```bash
docker compose exec -T db psql -U community_board -d community_board_quickstart -c "INSERT INTO members (email, nickname, password_hash) VALUES ('whale@example.com', '푸른고래', 'x'), ('hunt@example.com', '고래사냥', 'x'), ('wind@example.com', '산바람', 'x'), ('flower@example.com', '들꽃', 'x'); INSERT INTO posts (author_id, title, body) VALUES (1, '주말 모임 공지', '토요일 9시'), (1, 'Hiking 모임 후기', '즐거웠어요'), (1, '북한산 일정', '다음 모임은 일요일'), (2, '장비 추천', '배낭'), (3, '100% 완주', '지리산'), (3, '등산화 끈', '끈_묶는 법'), (3, '삭제된 모임 글', '본문'), (4, '1000미터 고지', '본문'), (4, '끈x 매듭', '본문'), (4, '역슬래시 \ 표기', '본문'); UPDATE posts SET deleted_at = now() WHERE id = 7"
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

### CB-US-10 게시글 검색

참고: [데이터 모델](data-model.md) 검색 조건, [계약](../contracts/posts.yaml) `GET /posts`

1. 로그인하지 않은 채 첫 화면을 열고, 검색 조건 "제목"을 골라 `모임`을 넣고 "검색"을 누릅니다.
   - 기대 결과: 검색창이 목록 위, 글쓰기 버튼 줄 위에 있습니다. 주소가 `/?field=title&q=모임`(인코딩됨)이고 "주말 모임 공지", "Hiking 모임 후기" 2개만 보입니다. 검색창에 "제목"과 `모임`이 그대로 있습니다.
   - API: `curl -s 'localhost:8080/posts?field=title&q=%EB%AA%A8%EC%9E%84'` → `items` 2개, `totalPages` 1.
2. 조건을 "제목+내용"으로 바꿔 `모임`을 검색합니다.
   - 기대 결과: "북한산 일정"까지 3개가 보입니다. 삭제된 "삭제된 모임 글"은 없습니다.
3. 조건을 "작성자"로 바꿔 `푸른고래`를 검색하고, 이어서 `고래`를 검색합니다.
   - 기대 결과: `푸른고래`는 1번 회원의 글 3개입니다. `고래`는 1번과 2번 회원의 글 4개입니다(CB-D-026).
4. 조건 "제목"으로 `hiking`을, 다음으로 `100%`, `끈_`, `\`를 검색합니다. 조건 "제목+내용"으로 `끈_`을 검색합니다.
   - 기대 결과: `hiking`은 "Hiking 모임 후기" 1개(대소문자 무시). `100%`는 "100% 완주" 1개이고 "1000미터 고지"는 없습니다. 제목 `끈_`은 결과 없음("끈x 매듭"이 나오면 안 됩니다). `\`는 "역슬래시 \ 표기" 1개. 제목+내용 `끈_`은 "등산화 끈" 1개(`%`, `_`, `\`는 일반 글자).
5. 검색어를 비우고 "검색"을 누릅니다. 다음으로 띄어쓰기만 넣고 "검색"을 누릅니다. 다음으로 `  모임  `(앞뒤 공백)을 조건 "제목"으로 검색합니다.
   - 기대 결과: 앞의 두 번은 삭제되지 않은 9개 전체 목록이고, 검색창 조건은 고른 값 그대로입니다(CB-FR-006, CB-D-027). 앞뒤 공백 검색은 1번과 같은 2개입니다.
   - API: `curl -s 'localhost:8080/posts?field=author&q=%20%20'` → `items` 9개. `curl -si 'localhost:8080/posts?field=nickname&q=a'`, `curl -si 'localhost:8080/posts?field=nickname&q='` → 둘 다 `400`.
6. 조건 "제목", "작성자", "제목+내용"으로 차례로 `없는말`을 검색합니다. "전체 목록 보기"를 누릅니다. 다시 아무 검색이나 한 뒤 머리글 "COMMUNITY"를 누릅니다.
   - 기대 결과: 셋 다 "‘없는말’ 검색 결과가 없어요"가 보이고 페이지 이동 영역이 없습니다. "제목", "작성자"일 때만 "검색어를 바꾸거나 검색 조건을 ‘제목+내용’으로 넓혀 보세요."가 보입니다(CB-D-028). "전체 목록 보기"와 "COMMUNITY"는 `/`의 전체 목록이고, 검색창은 조건 "제목+내용"과 빈 검색어입니다.
7. 검색 결과의 페이지 이동을 봅니다. 게시글 41개를 더 넣고(아래 명령), 조건 "작성자"로 `산바람`을 검색해 "3페이지"를 누릅니다. 이어서 주소의 `page`를 `9`로 바꿔 엽니다.

```bash
docker compose exec -T db psql -U community_board -d community_board_quickstart -c "INSERT INTO posts (author_id, title, body) SELECT 3, '추가 글 ' || n, '본문' FROM generate_series(1, 41) n"
```

   - 기대 결과: `산바람` 결과는 43개, 3페이지까지입니다. 페이지 링크 주소에 `field=author`와 `q`가 붙어 있고, 3페이지에는 "추가 글 1", "등산화 끈", "100% 완주"가 이 순서로 보입니다. 9페이지는 "9페이지에는 게시글이 없어요"와 "게시글은 3페이지까지 있어요."이고 "첫 페이지로"는 같은 검색의 1페이지로 갑니다.
8. 검색 결과에서 글 하나를 열고 "목록으로"를 누릅니다. 다시 검색 결과에서 글을 열고 브라우저의 뒤로 가기를 누릅니다.
   - 기대 결과: "목록으로"는 `/` 전체 목록입니다. 뒤로 가기는 검색 결과 화면이고 검색창에 그 조건과 검색어가 보입니다(plan.md 3절 "상세의 \"목록으로\"", "검색창").

## 자동 검증

```bash
scripts/check.sh
```
