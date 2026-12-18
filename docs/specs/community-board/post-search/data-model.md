# 데이터 모델: 게시글 검색

<!-- 필드 제약의 원본은 이 파일입니다. 다른 문서는 제약을 다시 쓰지 않고 `data-model.md`의 `<엔티티>.<필드>`로 가리킵니다. -->

이 기능은 테이블과 컬럼을 바꾸지 않습니다. 검색 대상 필드의 제약은 그 필드를 만든 기능의 `data-model.md`에 있습니다.

- Post.title, Post.body, Post.deletedAt: [post-reading data-model.md](../post-reading/data-model.md)
- Member.nickname: [post-reading data-model.md](../post-reading/data-model.md), [member-auth data-model.md](../member-auth/data-model.md)

## 검색 조건

목록을 검색할 때 받는 값입니다. 저장하지 않습니다. 계약 `GET /posts`의 `field`, `q` 쿼리입니다.

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| field | enum | `all`(제목+내용), `title`(제목), `author`(작성자) 중 하나. 없으면 `all`. 그 밖의 값(빈 값 포함)은 API가 `q`와 관계없이 400을 줍니다. API는 `field`를 `q`보다 먼저 검사합니다 | CB-FR-005 |
| q | text | 선택. 앞뒤 공백(띄어쓰기, 줄바꿈 등)을 지운 값을 검색어로 씁니다. 지운 값이 비어 있으면 검색하지 않고 전체 목록입니다. 길이 제한은 없습니다 | CB-FR-006, CB-D-027 |

### 일치 규칙

검색어(q의 앞뒤 공백을 지운 값)가 비어 있지 않을 때, 삭제되지 않은 게시글(Post.deletedAt이 비어 있음) 중 아래에 맞는 글만 결과에 넣습니다.

| field | 맞는 글 | 근거 |
|---|---|---|
| `all` | Post.title이나 Post.body에 검색어가 들어 있음 | CB-FR-005, CB-D-026 |
| `title` | Post.title에 검색어가 들어 있음 | CB-FR-005, CB-D-026 |
| `author` | 작성자의 Member.nickname에 검색어가 들어 있음 | CB-FR-005, CB-D-026 |

- "들어 있음"은 연속한 일부가 같다는 뜻입니다. 영문 대소문자는 구분하지 않습니다(CB-D-026).
- 검색어 안의 공백은 지우지 않고 그대로 비교합니다. `%`, `_`, `\`도 일반 글자로 비교합니다.
- 결과의 순서와 페이지 크기, 댓글 수는 검색하지 않을 때의 목록과 같습니다(post-reading plan.md 3절 "최신순", "페이지", "댓글 수").
