# 데이터 모델: 게시글 열람

<!-- 필드 제약의 원본은 이 파일입니다. 다른 문서는 제약을 다시 쓰지 않고 `data-model.md`의 `<엔티티>.<필드>`로 가리킵니다. -->

이 기능에서 세 테이블을 처음 만듭니다. 이 기능이 읽지 않는 필드도 프로젝트 스펙 핵심 엔티티에 있는 것은 함께 만듭니다(plan.md 3절 "회원 테이블"). 그런 필드의 값 검증(이메일 형식, 비밀번호 규칙 등)은 그 필드를 쓰는 기능에서 합니다.

## Member (회원, `members`)

서비스에 가입한 사용자. 프로젝트 스펙 핵심 엔티티 "회원".

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| id | bigint | 필수, 자동 증가, 기본 키 | 핵심 엔티티 |
| email | text | 필수, 고유 | CB-FR-027, CB-FR-031 |
| nickname | text | 필수, 고유, 2~12자 | CB-FR-029, CB-FR-031 |
| passwordHash | text | 필수. 해시 방식은 회원가입 기능에서 정합니다 | CB-FR-027 |
| role | text | 필수, `member` 또는 `admin`, 기본 `member` | CB-D-004, 3절 역할별 권한 |
| createdAt | timestamptz | 필수, 기본 현재 시각 | 핵심 엔티티 |

### 관계

- Post와 1:N — 회원 한 명이 게시글을 여럿 씁니다
- Comment와 1:N — 회원 한 명이 댓글을 여럿 씁니다

## Post (게시글, `posts`)

회원이 쓴 글. 프로젝트 스펙 핵심 엔티티 "게시글".

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| id | bigint | 필수, 자동 증가, 기본 키. 목록의 "번호"로 보입니다 | CB-FR-001 |
| authorId | bigint | 필수, Member.id 참조 | CB-FR-001, CB-FR-009 |
| title | text | 필수, 1~50자 | CB-FR-012, CB-FR-013, CB-D-001 |
| body | text | 필수, 1~5,000자 | CB-FR-012, CB-FR-013 |
| viewCount | integer | 필수, 0 이상, 기본 0. 상세를 열 때마다 1 오릅니다 | CB-FR-001, CB-FR-010 |
| createdAt | timestamptz | 필수, 기본 현재 시각 | CB-FR-001, CB-FR-009 |
| updatedAt | timestamptz | 선택. 비어 있으면 수정된 적 없음 | CB-FR-018 |
| deletedAt | timestamptz | 선택. 값이 있으면 삭제됨. 목록과 상세에서 제외합니다 | CB-FR-021, CB-D-008 |

### 관계

- Member와 N:1 — `authorId`
- Comment와 1:N — 게시글 하나에 댓글이 여럿 달립니다

### 상태 전이

이 기능은 상태를 바꾸지 않고 읽기만 합니다. 전이는 다른 기능이 만듭니다.

| 현재 상태 | 이벤트 | 다음 상태 | 근거 |
|---|---|---|---|
| (없음) | 작성 (CB-US-5) | 게시됨 | CB-FR-012 |
| 게시됨 | 수정 (CB-US-7) | 게시됨, `updatedAt` 있음 | CB-FR-017, CB-FR-018 |
| 게시됨 | 삭제 (CB-US-8) | 삭제됨, `deletedAt` 있음 | CB-FR-021, CB-D-008 |

- 열람 규칙: 게시됨은 목록과 상세에 보입니다. 삭제됨은 목록에 없고 상세는 찾을 수 없음(404)입니다.

## Comment (댓글, `comments`)

게시글에 달린 글. 프로젝트 스펙 핵심 엔티티 "댓글". 이 기능은 게시글별 댓글 수만 셉니다.

### 필드

| 필드 | 타입 | 제약 | 근거 |
|---|---|---|---|
| id | bigint | 필수, 자동 증가, 기본 키 | 핵심 엔티티 |
| postId | bigint | 필수, Post.id 참조 | 핵심 엔티티 |
| authorId | bigint | 필수, Member.id 참조 | 핵심 엔티티 |
| body | text | 필수, 1~500자 | CB-FR-023 |
| createdAt | timestamptz | 필수, 기본 현재 시각 | CB-FR-024 |
| deletedAt | timestamptz | 선택. 값이 있으면 삭제됨. 댓글 수에서 제외합니다 | CB-FR-040, CB-D-010 |

### 관계

- Post와 N:1 — `postId`
- Member와 N:1 — `authorId`

## 파생 값

| 값 | 정의 | 근거 |
|---|---|---|
| 댓글 수 | 게시글의 Comment 중 `deletedAt`이 비어 있는 것의 개수 | CB-FR-001, CB-FR-040 |
| 수정 여부 | Post.updatedAt이 있으면 수정됨. 계약은 `PostDetail.updatedAt`의 유무로 전합니다 | CB-FR-018, 핵심 엔티티 "수정 여부" |
| 전체 페이지 수 | 삭제되지 않은 Post 개수를 20으로 나눠 올림 | CB-FR-002, CB-D-002 |
