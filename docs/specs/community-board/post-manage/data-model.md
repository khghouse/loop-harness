# 데이터 모델: 게시글 관리

<!-- 필드 제약의 원본은 이 파일입니다. 다른 문서는 제약을 다시 쓰지 않고 `data-model.md`의 `<엔티티>.<필드>`로 가리킵니다. -->

이 기능은 기존 `posts`, `comments` 테이블(마이그레이션 00001)을 그대로 쓰고, 운영 로그 테이블 `admin_logs`(마이그레이션 00003)에 게시글 삭제를 더합니다(새 마이그레이션 00004). Member는 `../member-auth/data-model.md`, Post의 나머지 필드는 `../post-reading/data-model.md`와 `../post-writing/data-model.md`, Comment는 `../comments/data-model.md`가 원본이고, 이 기능은 아래에 적은 것만 더하거나 읽습니다.

## Post (게시글, `posts`)

회원이 쓴 글. 프로젝트 스펙 핵심 엔티티 "게시글"의 "수정 여부", "삭제 여부". 테이블에는 두 필드가 이미 있고(post-reading), 이 기능이 처음으로 값을 씁니다. 이 기능부터 Post.updatedAt, Post.deletedAt의 원본은 이 파일입니다.

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| title | text | 수정할 때도 `../post-writing/data-model.md` Post.title과 같은 규칙입니다(앞뒤 공백을 지워 저장, 지운 뒤 1~50자, 공백만 있으면 비어 있음) | CB-FR-012, CB-FR-013, CB-FR-017, CB-D-022, 가정 "수정할 때도 작성과 같은 글자 수 제한과 빈 값 검사" |
| body | text | 수정할 때도 `../post-writing/data-model.md` Post.body와 같은 규칙입니다(입력한 그대로 저장, 1~5,000자, 공백만 있으면 비어 있음) | CB-FR-012, CB-FR-013, CB-FR-017, CB-D-022, 같은 가정 |
| updatedAt | timestamptz | 선택. 마지막으로 수정한 시각. 저장할 때마다 현재 시각으로 바꿉니다. 제목과 내용이 전과 같아도 바꿉니다(사용자 결정, 2026-12-16). 있으면 "수정됨"입니다 | CB-FR-018, CB-D-012 |
| deletedAt | timestamptz | 선택. 삭제한 시각. 있으면 삭제됨입니다. 행은 지우지 않습니다 | CB-FR-021, CB-D-008 |
| authorId, createdAt, viewCount | — | 수정, 삭제로 바뀌지 않습니다 | CB-FR-017 |

### 상태 전이

| 현재 상태 | 이벤트 | 다음 상태 | 근거 |
|---|---|---|---|
| 게시됨 | 수정 (CB-US-7, 작성자 본인) | 게시됨, `updatedAt` 있음 | CB-FR-017, CB-FR-018 |
| 게시됨 | 삭제 (CB-US-8, 작성자 본인 또는 관리자) | 삭제됨, `deletedAt` 있음 | CB-FR-019, CB-FR-021 |

- 수정은 작성자 본인만 합니다. 관리자도 남의 글은 수정하지 못하고(3절 역할별 권한 "게시글 수정"), 자기 글은 수정합니다(CB-D-004).
- 삭제됨은 목록과 상세 어디에서도 보이지 않고(`../post-reading/data-model.md` Post "열람 규칙", 가정 "삭제된 게시글은 상세 화면으로도 열람할 수 없습니다"), 수정, 삭제, 수정용 읽기의 대상도 아닙니다(없는 게시글과 같이 404). 되살리지 않습니다.
- 게시글을 삭제하면 같은 요청 안에서 그 게시글의 게시됨 댓글을 모두 삭제됨으로 바꿉니다(Comment "게시글 삭제"). 이미 삭제된 댓글의 `deletedAt`은 바꾸지 않습니다.
- 게시글 삭제, 댓글 삭제, 운영 로그 기록(AdminLog "기록 조건")은 함께 되거나 함께 안 됩니다. 이미 삭제된 게시글이면 어느 것도 하지 않습니다.

## Comment (댓글, `comments`)

`../comments/data-model.md` Comment가 원본입니다. 이 기능은 그 파일의 상태 전이 "게시글 삭제 (CB-US-8, post-manage)"를 만듭니다.

| 필드 | 이 기능의 규칙 | 근거 |
|---|---|---|
| deletedAt | 게시글을 삭제할 때 그 게시글의 게시됨 댓글에 게시글과 같은 시각으로 기록합니다. 댓글마다 운영 로그를 남기지 않습니다 | CB-FR-022, 가정 "게시글과 함께 삭제된 댓글도 영구 삭제하지 않고 보관" |

## AdminLog (운영 로그, `admin_logs`)

관리자가 수행한 관리 내역. 프로젝트 스펙 핵심 엔티티 "운영 로그". 테이블은 댓글 기능이 만들었고(마이그레이션 00003, `../comments/data-model.md` AdminLog), 이 기능이 게시글 삭제를 더합니다(마이그레이션 00004). 이 기능부터 AdminLog의 원본은 이 파일입니다. 화면은 없고 DB에만 남깁니다(프로젝트 스펙에 운영 로그 화면이 없습니다).

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| id | bigint | 필수, 자동 증가, 기본 키 | 핵심 엔티티 |
| adminId | bigint | 필수, Member.id 참조. 삭제한 관리자 | 핵심 엔티티 "어떤 관리자가", CB-FR-038 |
| action | text | 필수. `delete_comment` 또는 `delete_post`(DB CHECK) | 핵심 엔티티 "어떤 콘텐츠를 삭제했는지", 가정 "운영 로그에 남기는 관리 내역" |
| commentId | bigint | `action`이 `delete_comment`이면 필수, Comment.id 참조. `delete_post`이면 비어 있습니다 | CB-FR-038 |
| postId | bigint | 새 필드. `action`이 `delete_post`이면 필수, Post.id 참조. `delete_comment`이면 비어 있습니다 | CB-FR-038, CB-US-8 수용 시나리오 4 |
| createdAt | timestamptz | 필수, 기본 현재 시각. 삭제한 시각 | CB-FR-038 |

- 기록 조건: 관리자(Member.role `admin`)가 남이 쓴 게시글(Post.authorId가 관리자 자신이 아닌 것)을 삭제했을 때만 `delete_post` 한 행을 남깁니다. 관리자가 자기 글을 지우면 남기지 않습니다(CB-D-024). 댓글 삭제의 기록 조건은 그대로입니다(`delete_comment`, `../comments/data-model.md` AdminLog).
- 게시글과 함께 삭제된 댓글은 따로 행을 남기지 않습니다. 관리 내역은 게시글 삭제 하나입니다.
- 마이그레이션 00004는 `post_id`를 더하고, `action` CHECK에 `delete_post`를 더하며, `action`별 필수 필드 CHECK를 위 표대로 바꿉니다. Down은 `delete_post` 행이 없을 때만 되돌릴 수 있습니다(되돌리면 그 행이 CHECK에 맞지 않습니다). 기존 `delete_comment` 행은 그대로 맞습니다.
- 행은 고치거나 지우지 않습니다.

### 관계

- Member와 N:1 — 관리자 한 명이 로그를 여럿 남깁니다.
- Comment와 N:1, Post와 N:1 — 삭제한 콘텐츠를 가리킵니다. 행마다 둘 중 하나만 있습니다.

## 이 기능이 읽는 다른 엔티티

| 엔티티.필드 | 쓰는 곳 | 원본 |
|---|---|---|
| Member.id, Member.role | 수정, 삭제 권한, 운영 로그 기록 조건 | member-auth data-model.md, CB-D-003, CB-D-004 |
| Post.authorId | 수정, 삭제 권한(작성자 본인인지) | post-reading data-model.md |

## 계산 값

| 값 | 정의 | 근거 |
|---|---|---|
| 수정 가능(`canEdit`) | 요청한 회원이 Post.authorId 본인. 역할과 관계없습니다. 로그인하지 않았으면 거짓 | CB-FR-011, CB-FR-017, CB-D-004, 3절 역할별 권한 |
| 삭제 가능(`canDelete`) | 요청한 회원이 Post.authorId 본인이거나 Member.role이 `admin`. 로그인하지 않았으면 거짓 | CB-FR-011, CB-FR-019, CB-D-003, 3절 역할별 권한 |
| 함께 삭제되는 댓글 수 | 삭제 팝업에 보이는 수. 상세 화면의 "댓글 N"과 같은 값입니다(화면에서 댓글을 등록하거나 지웠으면 바뀐 값) | CB-FR-022, plan.md 3절 "시안의 제안 문구" |

## 화면의 입력값

수정 화면의 제목 입력, 내용 입력, 글자 수 표시는 `../post-writing/data-model.md` "화면의 입력값"과 같습니다. 처음 값은 지금 저장된 Post.title, Post.body입니다(CB-FR-017).
