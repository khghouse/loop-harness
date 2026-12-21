---
status: accepted
date: 2026-12-22
decision-makers: 프로젝트 오너
consulted: Claude (Copier 문서 조사, 로컬 실험, 제안)
confidence: medium
---

# 하네스와 스택 킷을 각각 Copier 템플릿 저장소로 떼어 내고, 파일마다 주인 층을 하나로 정합니다

## 맥락과 문제

사용자는 다음 프로젝트가 같은 기술 스택(Go, Next.js, PostgreSQL)을 쓰면 세팅을 다시 하지 않으려 합니다. 그래서 하네스와 스택별 환경(스택 킷)을 템플릿으로 떼어 내기로 했습니다(2026-12-15, `harness/progress.md` "스택 킷"). 순서는 다음과 같습니다.

1. 하네스 가이드에서 스택과 프로젝트의 값을 뺍니다(ADR-0027). 끝났습니다.
2. 층 경계, 템플릿 변수, 세팅 가이드의 분기를 ADR로 정합니다. 이 ADR입니다.
3. 킷을 추출하고 CI를 둡니다.

2와 3은 P2 기능이 끝난 뒤로 미뤘고, P2는 2026-12-18에 끝났습니다.

템플릿 도구는 Copier로 정했습니다. 질문으로 빈칸을 채우고, 어느 템플릿의 어느 버전에서 왔는지 답 파일에 남기며, `copier update`로 템플릿 개선을 받아옵니다. 이 ADR에서 정할 것은 다섯 가지입니다.

- 템플릿을 어디에 둘지
- 저장소의 파일을 어느 층(하네스, 스택, 프로젝트)이 가질지
- 두 층이 함께 쓰는 루트 `AGENTS.md`를 누가 가질지
- 템플릿 변수
- 세팅 가이드의 분기

## 결정 동인

- 하네스 개선을 이미 만든 프로젝트로 옮길 수 있어야 합니다. 하네스는 계속 바뀌고 있습니다(ADR 30개).
- 하네스와 스택은 따로 바뀌고 따로 쓰입니다. 다른 스택의 프로젝트도 하네스는 씁니다.
- 이 저장소에서 계속 하네스를 돌려 보며 다듬을 수 있어야 합니다.
- 한 경로를 두 템플릿이 만들면 안 됩니다. 로컬 실험(아래 "참고")에서 두 템플릿이 같은 파일을 만들었더니, 한쪽 템플릿을 update할 때 다른 쪽이 만든 그 파일이 지워졌습니다.

## 검토한 선택지

템플릿 위치:

- 새 저장소 두 개(하네스 템플릿, 스택 킷)를 두고, 이 저장소는 두 템플릿을 적용한 샘플 프로젝트가 됩니다
- 이 저장소 안 `templates/harness/`, `templates/stack-go-next-pg/`에 두고 `_subdirectory`로 고릅니다
- 하네스와 스택을 템플릿 하나로 합치고 질문으로 스택을 고릅니다

루트 `AGENTS.md`의 주인:

- 하네스가 갖고, 스택 명령은 스택 킷이 갖는 명령 파일로 옮깁니다
- 스택 킷이 갖고, 하네스 규칙 줄도 스택 킷에 넣습니다

## 결정

선택: "새 저장소 두 개"와 "루트 `AGENTS.md`는 하네스가 갖고 스택 명령은 명령 파일로 옮김".

새 저장소 두 개를 고른 이유는 셋입니다.

- Copier 문서가 템플릿 하나에 저장소 하나를 권합니다.
- 버전은 git 태그로 매기는데, 태그는 저장소 전체에 붙습니다. 그래서 한 저장소에 두 템플릿을 두면 하네스와 스택의 버전을 따로 매길 수 없습니다.
- 다른 스택의 프로젝트도 하네스 템플릿만 적용하면 됩니다.

루트 `AGENTS.md`를 하네스가 갖는 이유는 둘입니다. 이 파일의 대부분이 하네스 규칙(문체, 가이드 위치, PR 방식, 컨텍스트 관리, 커밋 메시지)이고, 스택 킷이 여러 개가 되어도 하네스 규칙을 킷마다 복제하지 않아도 되기 때문입니다.

### 템플릿 위치와 고치는 흐름

| 저장소 | 담는 것 | 답 파일 |
|---|---|---|
| 하네스 템플릿(가칭 `loop-harness-template`) | 아래 "하네스" 층 | `.copier-answers.harness.yml` |
| 스택 킷(가칭 `stack-go-next-pg`) | 아래 "스택" 층 | `.copier-answers.stack.yml` |
| 이 저장소 | 두 템플릿을 적용한 샘플 프로젝트(커뮤니티 게시판) | 위 두 파일 |

- **하네스를 고치는 곳:** 하네스 템플릿 저장소에서 PR로 고치고 태그를 답니다. 이 저장소는 `copier update --answers-file .copier-answers.harness.yml`로 받는 PR을 엽니다. ADR-0019의 "하네스 변경도 `harness/<주제>` 브랜치와 PR"은 템플릿 저장소의 규칙이 됩니다.
- **하네스 개발 기록:** `harness/progress.md`와 하네스 조사 자료(`research_notes/`, `reports/`)는 템플릿 저장소에 두고 `_exclude`로 프로젝트에 넣지 않습니다. 프로젝트마다 비우던 `progress.md`(ADR-0003)를 템플릿에서 빼는 것과 같습니다.
- 두 템플릿은 `_min_copier_version`으로 실험한 버전(9.19.1) 이상을 요구합니다.

### 층 분류

| 층 | 파일 |
|---|---|
| 하네스 | `harness/`(`progress.md` 제외), `.agents/skills/`, `.claude/skills`(링크), `.claude/agents/`, `.claude/settings.json`, 루트 `CLAUDE.md`, 루트 `AGENTS.md` |
| 스택 | `compose.yaml`, `scripts/check.sh`, `.github/workflows/check.yml`, `.node-version`, `.gitignore`, `backend/`와 `frontend/`의 빈 뼈대와 설정(`go.mod`, `tools.mod`, `.golangci.yml`, `sqlc.yaml`, `package.json`, `next.config.ts`, `playwright.config.ts`, `eslint.config.mjs` 등), `backend/AGENTS.md`, `frontend/AGENTS.md`와 각 `CLAUDE.md`, 명령 파일, `docs/tech-stack.md` |
| 프로젝트 | `docs/specs/`, `docs/references/`, `docs/architecture.md`, `docs/decisions/`, 루트 `README.md`, 기능 코드, 마이그레이션, 쿼리, 계약, E2E |

- **한 경로는 한 층만 만듭니다.** 두 층에 걸치는 파일은 한 층이 갖고, 다른 층이 필요한 내용은 그 층에 넣습니다. 예를 들어 `.gitignore`는 스택이 갖고, 하네스가 필요한 줄(`.claude/worktrees/`)도 스택 킷의 `.gitignore`에 넣습니다.
- 스택 킷의 뼈대는 세팅 완료 정의(`harness/specs/setup/README.md`)를 만족하는 빈 앱까지입니다. 기능 코드, 마이그레이션, 계약은 넣지 않습니다.
- 스택 ADR(`docs/decisions/` 0001~0007, 0010)은 킷에 넣지 않습니다. ADR은 그 프로젝트의 결정 기록이라 프로젝트 층입니다. 킷의 `docs/tech-stack.md`가 버전과 선택 근거를 담습니다.

### 루트 AGENTS.md와 명령 파일

- 지금 루트 `AGENTS.md`의 "검증 명령"과 "QA 실행" 절은 스택 킷이 갖는 명령 파일 하나로 옮깁니다. 이름은 3단계에서 정합니다(예: `docs/commands.md`).
- 루트 `CLAUDE.md`는 `@AGENTS.md`와 함께 명령 파일을 `@`로 불러옵니다. 루트 `AGENTS.md`에는 "검증 명령과 QA 실행은 <명령 파일>에 있습니다"라는 줄을 둡니다.
- 이 ADR은 ADR-0027 "결정"에서 명령과 값을 두는 곳만 바꿉니다. 루트 `AGENTS.md`의 두 절에서 명령 파일로 옮깁니다. "하네스 가이드에는 스택과 프로젝트의 값을 쓰지 않는다"는 그대로입니다. 3단계에서 하네스 가이드가 "루트 `AGENTS.md`의 검증 명령, QA 실행"을 가리키는 곳을 명령 파일로 고칩니다.

### 템플릿 변수

- **스택 킷:**
  - 프로젝트 slug: Go 모듈 경로, 계약 경로, `compose.yaml`의 `name`
  - DB 이름과 사용자
  - 포트 8개(개발, E2E, 기능 QA, 통합 검증 QA의 백엔드와 프론트엔드). 기본값은 지금 값입니다.
- **하네스 템플릿:** 문서 언어. 통합 방식(지금은 PR 방식만 있음)을 질문으로 둘지는 3단계에서 정합니다.

### 세팅 가이드의 분기

3단계에서 `harness/specs/setup/README.md`에 다음 분기를 넣습니다.

- 기술 스택 ADR이 정한 스택이 킷의 스택과 같으면, `copier copy`로 뼈대를 만들고 완료 정의만 확인합니다.
- 다르면 지금처럼 세팅합니다.

### 결과

- 좋은 점: 새 프로젝트는 `copier copy` 두 번으로 하네스와 스택 뼈대를 갖습니다. 이 저장소의 세팅에서 한 일(compose, 검증 명령, CI, 린트, E2E 설정)을 다시 하지 않습니다.
- 좋은 점: 하네스 개선은 `copier update`로 프로젝트에 들어옵니다. 프로젝트에서 고친 줄과 겹치면 충돌로 표시되고, 답 파일의 버전으로 프로젝트가 어디까지 받았는지 보입니다.
- 나쁜 점: 하네스를 고치는 일이 PR 두 개(템플릿 저장소, 이 저장소의 update)가 되고, 사용자의 머지도 두 번이 됩니다.
- 나쁜 점: 스택 킷의 `.jinja` 파일은 템플릿 저장소에서 그대로 실행되지 않습니다. 킷을 고친 뒤에는 기본 답으로 찍어 내 `scripts/check.sh`를 돌려야 하고, 3단계에서 그 CI를 둡니다.
- 나쁜 점: Copier(Python 도구)를 설치해야 합니다.
- 나쁜 점: 명령이 루트 `AGENTS.md` 밖으로 나갑니다. Claude Code는 `CLAUDE.md`의 `@`로 불러오지만, Codex 같은 다른 도구가 `AGENTS.md`의 가리킴만으로 명령 파일을 읽는지는 확인하지 못했습니다.
- 나쁜 점: 지금 저장소를 템플릿 적용 상태로 바꾸는 일(기존 파일 위에 `copier copy`를 돌려 답 파일을 만들고 차이를 맞춤)이 3단계에 들어갑니다.

### 확인 방법

3단계가 끝난 뒤 확인합니다.

- 빈 폴더에 두 템플릿을 기본 답으로 `copier copy`하면 `scripts/check.sh`가 exit 0입니다. 스택 킷 CI가 이것을 돌립니다.
- 두 템플릿이 만드는 파일 목록이 겹치지 않습니다. 스택 킷 CI가 두 템플릿을 찍어 낸 뒤 경로 목록을 비교합니다.
- 이 저장소에 두 템플릿을 적용한 뒤의 diff에 템플릿 변수로 설명되지 않는 차이가 없습니다.
- 하네스 템플릿에 태그를 단 뒤, 이 저장소에서 `copier update --answers-file .copier-answers.harness.yml`이 스택 파일을 건드리지 않고 하네스 변경만 가져옵니다.

## 선택지별 장단점

### 이 저장소 안 templates/ 폴더

- 좋은 점: 저장소가 늘지 않고, 하네스를 고치는 PR이 지금처럼 하나입니다.
- 나쁜 점: 태그가 저장소 전체에 붙어 하네스와 스택의 버전을 따로 매길 수 없습니다. 샘플 프로젝트의 커밋이 템플릿 이력에 섞입니다. Copier 문서가 권하지 않는 구성입니다.

### 템플릿 하나로 합침

- 좋은 점: 답 파일과 update가 하나입니다.
- 나쁜 점: 다른 스택의 프로젝트가 하네스만 받으려면 질문으로 스택 파일을 모두 끄는 조건을 넣어야 합니다. 스택 킷이 늘수록 템플릿 하나가 커집니다.

### 스택 킷이 루트 AGENTS.md를 가짐

- 좋은 점: 명령이 지금처럼 루트 `AGENTS.md`에 남고, ADR-0027을 바꾸지 않습니다.
- 나쁜 점: 하네스 규칙 줄이 바뀔 때마다 모든 스택 킷을 고쳐야 합니다. 스택 킷을 쓰지 않는 프로젝트는 루트 `AGENTS.md`를 손으로 만들어야 합니다.

## 참고

- [Copier, Configuring a template](https://copier.readthedocs.io/en/stable/configuring/): `_answers_file`, `_exclude`, `_subdirectory`, `_min_copier_version`, 템플릿 하나에 저장소 하나를 권함
- [Copier, Updating a project](https://copier.readthedocs.io/en/stable/updating/): 답 파일의 버전에서 새 버전까지의 차이를 로컬 수정 위에 적용, 충돌은 inline 표시(기본) 또는 `.rej`
- [Copier, PyPI](https://pypi.org/project/copier/): 9.19.1(2026-10-13)
- 로컬 실험(2026-12-21, Copier 9.19.1, Homebrew 설치, 저장소 밖 임시 폴더)
  - 템플릿 하나: `copy`가 빈칸을 채우고 답 파일에 `_commit`을 남겼습니다. 템플릿 v2로 `update`하자 템플릿에만 있는 변경은 들어왔고, 프로젝트에서만 고친 줄은 남았으며, 양쪽에서 고친 줄은 `<<<<<<< before updating` 표시로 남았습니다.
  - 템플릿 둘: 답 파일을 나눠 한 프로젝트에 둘 다 `copy`할 수 있었습니다. `update --answers-file .copier-answers.stack.yml`은 그 템플릿만 v2로 올렸습니다.
  - 같은 경로: 두 번째 템플릿이 이미 있는 `AGENTS.md`를 만들려 하자 `conflict`로 멈췄고, 내용은 첫 템플릿의 것으로 남았습니다. 두 번째 템플릿이 v2에서 그 파일을 빼고 update하자, 첫 템플릿이 만든 `AGENTS.md`가 지워졌습니다.
  - 답 파일의 `_src_path`는 `copy`에 준 경로 그대로 저장됩니다. 상대 경로로 copy하면 다른 폴더에서 `update`가 "Updating is only supported in git-tracked templates."로 실패했습니다. 템플릿 주소는 git URL이나 절대 경로로 줍니다.
- 확인하지 못한 것: Copier 문서의 여러 템플릿 적용 절 원문(위 실험으로 동작만 확인), Codex가 `AGENTS.md`의 가리킴으로 다른 파일을 읽는지
- 이 하네스의 판단: 층 분류, 루트 `AGENTS.md`의 주인, 명령 파일, 하네스 개발 기록을 템플릿에서 빼는 것, 템플릿 변수
- 관련: ADR-0003(하네스는 `harness/`), ADR-0019(하네스 변경도 PR), ADR-0027(하네스 가이드에 스택과 프로젝트 값을 쓰지 않음)
