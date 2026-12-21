# 데이터 모델: 게시글 정렬

<!-- 필드 제약의 원본은 이 파일입니다. 다른 문서는 제약을 다시 쓰지 않고 `data-model.md`의 `<엔티티>.<필드>`로 가리킵니다. -->

이 기능은 테이블과 컬럼을 바꾸지 않습니다. 정렬에 쓰는 필드의 제약은 그 필드를 만든 기능의 `data-model.md`에 있습니다.

- Post.createdAt, Post.id, Post.viewCount, Post.deletedAt, Comment.deletedAt: [post-reading data-model.md](../post-reading/data-model.md)
- 검색 조건.field, 검색 조건.q: [post-search data-model.md](../post-search/data-model.md)

## 정렬 조건

목록의 순서를 정할 때 받는 값입니다. 저장하지 않습니다. 계약 `GET /posts`의 `sort` 쿼리입니다.

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| sort | enum | `latest`(최신순), `views`(조회순), `comments`(댓글순) 중 하나. 없으면 `latest`. 그 밖의 값(빈 값 포함)은 API가 400을 줍니다 | CB-FR-007 |

### 순서 규칙

목록에 들어가는 글(삭제되지 않은 글, 검색 중이면 검색에 맞는 글)을 아래 순서로 놓습니다. 페이지 크기와 페이지 수, 검색 조건은 정렬과 관계없이 같습니다.

| sort | 순서 | 근거 |
|---|---|---|
| `latest` | Post.createdAt 내림차순, 같으면 Post.id 내림차순(post-reading plan.md 3절 "최신순") | CB-FR-007 |
| `views` | Post.viewCount 내림차순, 같으면 `latest`의 순서 | CB-FR-007, plan.md 3절 "같은 값의 순서" |
| `comments` | 댓글 수 내림차순, 같으면 `latest`의 순서. 댓글 수는 삭제되지 않은 댓글(Comment.deletedAt이 비어 있음)만 셉니다. 목록에 보이는 댓글 수와 같은 값입니다 | CB-FR-007, CB-FR-040, plan.md 3절 "같은 값의 순서" |

- 검색 결과에도 같은 순서 규칙을 씁니다(CB-FR-007).
