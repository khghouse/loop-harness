---
status: accepted
date: 2026-12-14
decision-makers: 프로젝트 오너
consulted: Claude (post-writing 회고, 레퍼런스 조사, 제안)
confidence: medium
---

# 기능 범위 밖으로 미룬 일은 프로젝트의 후속 일 목록에 남깁니다

## 맥락과 문제

`post-writing`에서 PM은 두 가지를 "이 기능에서 다루지 않음"으로 정했습니다.

- QA 1회차 QC-018 4단계: 백엔드에 연결하지 못하면 공통 머리글(`getMe`) 때문에 모든 화면이 서버 오류가 됩니다. 회원 인증 때부터의 동작입니다.
- 코드 리뷰 D1: 줄 높이를 토큰으로만 쓰도록 `frontend/AGENTS.md` 스타일 규칙을 넓힐지. "필요하면 `harness/conventions/README.md`로 따로" 하기로 했습니다.

두 결정은 기능의 `progress.md` 로그에만 있습니다. 기능이 끝나면 그 로그를 다시 읽을 일이 없어, 미룬 일을 아무도 찾지 못합니다.
코드 리뷰 가이드(`roles/code-review.md`)는 "이번 범위 밖의 기존 문제"를 보고하지 않게 하고, 프로젝트 스펙의 "미결 사항"은 요구사항 질문을 최대 3개만 둡니다. 미룬 일을 둘 곳이 없습니다.

## 검토한 선택지

- 프로젝트 폴더에 후속 일 목록 파일(`docs/specs/<project>/follow-ups.md`)을 둡니다
- GitHub issue로 남깁니다
- 프로젝트 스펙의 "미결 사항"에 넣습니다
- 지금처럼 기능 `progress.md` 로그에만 남깁니다

## 결정

선택: "프로젝트 폴더에 후속 일 목록 파일을 둡니다". 이유: 미룬 일은 등록해 추적해야 사라지지 않습니다(Google eng-practices). 파일이면 기록이 기능 브랜치에 커밋되어 기능 PR과 함께 들어가고, 에이전트가 외부에 게시하지 않아도 됩니다. 하네스를 다른 저장소로 옮길 때도 같은 방식이 그대로 동작합니다.

- 위치: `docs/specs/<project>/follow-ups.md`. 서식은 `harness/specs/project/follow-ups.md`입니다.
- 기록하는 사람: PM. QA 결과, 코드 리뷰 지적, 구현과 QA가 올린 이슈 중 이 기능에서 하지 않기로 정한 것을 기록합니다. 결정을 `progress.md`에 기록할 때 같은 커밋으로 덧붙입니다.
- 항목: 기록일, 출처(기능과 로그 항목 또는 ID), 내용, 상태(`열림`, `처리함`, `하지 않음`).
- 덧붙이기만 합니다. 상태가 바뀌면 그 항목의 상태 칸만 고치고, 처리한 기능이나 이유를 적습니다.
- 꺼내 쓰는 때: PM은 새 기능을 시작할 때 `열림` 항목 중 그 기능과 관련된 것을 사용자에게 보입니다. 기능에 넣을지는 사용자가 정합니다(범위 변경, `roles/README.md` 에스컬레이션 기준).
- 프로젝트 스펙의 요구사항을 바꿔야 하는 일은 이 목록이 아니라 프로젝트 스펙 갱신(`harness/specs/project/README.md`)으로 다룹니다.

### 결과

- 좋은 점: 미룬 일이 한 곳에 모여, 기능을 고를 때 함께 볼 수 있습니다.
- 좋은 점: 기록이 기능 PR 안에서 리뷰되고 머지됩니다.
- 나쁜 점: 두 기능이 동시에 진행되면 이 파일에서 머지 충돌이 날 수 있습니다. 덧붙이기만 하므로 충돌은 작습니다.
- 나쁜 점: 목록이 길어지면 아무도 보지 않게 될 수 있습니다. 기능을 시작할 때 PM이 보이도록 해 줄입니다.

### 확인 방법

- 다음 기능의 `progress.md`에서 "이 기능에서 하지 않음" 결정마다 `follow-ups.md`에 항목이 있는지 봅니다.
- 다음 기능을 시작할 때 PM이 관련 항목을 사용자에게 보였는지 봅니다.

## 선택지별 장단점

### GitHub issue로 남깁니다

- 좋은 점: 검색, 라벨, 담당자 지정이 됩니다. 커밋이나 PR과 연결하기 쉽습니다.
- 나쁜 점: issue를 만드는 것은 외부 게시라 매번 사용자 확인이 필요합니다. 저장소 문서만 읽는 에이전트는 issue를 보지 못하고, 하네스를 옮길 때 같이 가지 않습니다.

### 프로젝트 스펙의 "미결 사항"에 넣습니다

- 좋은 점: 파일이 늘지 않습니다.
- 나쁜 점: 미결 사항은 기획서로 정할 요구사항 질문이고 최대 3개입니다. 기술 부채와 컨벤션 과제가 섞입니다.

### 기능 `progress.md` 로그에만 남깁니다

- 좋은 점: 할 일이 없습니다.
- 나쁜 점: 기능이 끝나면 다시 읽지 않아, 이번 두 건처럼 잊힙니다.

## 참고

- [Google eng-practices, Handling pushback](https://google.github.io/eng-practices/review/reviewer/pushback.html): 정리를 미루면 코드베이스가 나빠짐. 지금 고칠 수 없는 주변 문제는 버그로 등록해 스스로 맡음
- [Google eng-practices, What to look for](https://google.github.io/eng-practices/review/reviewer/looking-for.html): 기존 코드의 불일치는 버그를 등록하고 TODO를 남김
- [Scrum Guide 2020](https://scrumguides.org/scrum-guide.html): 제품 백로그는 팀이 하는 일의 단일 출처
- 이 하네스의 판단: 파일 위치와 항목, PM이 기록하고 기능 시작 때 보이는 것, 덧붙이기만 하는 규칙
- 근거 실행: `post-writing`의 QA 1회차 QC-018과 코드 리뷰 D1 결정 (`docs/specs/community-board/post-writing/progress.md`)
- 관련: ADR-0010(역할), 가이드 `harness/roles/pm.md`, `harness/roles/README.md`
