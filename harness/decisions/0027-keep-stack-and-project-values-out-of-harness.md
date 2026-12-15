---
status: accepted
date: 2026-12-15
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 하네스 가이드에는 기술 스택과 프로젝트의 값을 쓰지 않고, 실행 명령과 값은 루트 AGENTS.md에 둡니다

## 맥락과 문제

ADR-0003은 `harness/`를 다른 프로젝트로 옮기는 단위로 정했습니다. 그런데 샘플 프로젝트를 돌리며 하네스 가이드에 이 프로젝트의 값이 들어갔습니다(2026-12-15, `git grep`으로 확인).

- `harness/roles/qa.md`: QA DB `community_board_qa`, `createdb -U community_board`, goose와 `go run ./cmd/server`, `npm ci`, 포트 3100, 8180, 3200, 8280, 개발과 E2E 포트 목록, `frontend/`의 Playwright CLI 경로, Next.js 파일 `proxy.ts`
- `harness/roles/README.md`, `harness/roles/code-review.md`: 프로젝트 ID `CB-D`, `CB-FR-012`
- 스킬 `feature-spec`, `role-pm`의 예시 경로 `docs/specs/community-board/...`

이 값이 남아 있으면 하네스를 다른 프로젝트로 옮길 때마다 가이드를 고쳐야 하고, 같은 기술 스택의 다른 프로젝트에서도 DB 이름과 포트가 틀립니다. 사용자는 앞으로 하네스와 기술 스택별 환경(스택 킷)을 템플릿으로 떼어 다음 프로젝트에 적용하려 합니다. 그러려면 먼저 하네스에 스택과 프로젝트의 값이 없어야 합니다.

## 검토한 선택지

- 하네스 가이드는 절차와 원칙만 쓰고, 명령과 값은 루트 `AGENTS.md`에 둡니다. 하네스는 "AGENTS.md의 ○○ 절을 따릅니다"로 가리킵니다
- 하네스 가이드에 자리표시자(`<QA 포트>`)를 쓰고, 템플릿 도구가 프로젝트를 만들 때 값을 채웁니다
- 실행 명령을 모은 문서(`docs/runbook.md`)를 따로 두고 하네스가 그 문서를 가리킵니다
- 바꾸지 않습니다. 옮길 때 사람이 고칩니다

## 결정

선택: "하네스 가이드는 절차와 원칙만 쓰고, 명령과 값은 루트 `AGENTS.md`에 둡니다". 이유: 이미 "검증 명령"을 이 방식으로 쓰고 있습니다(하네스는 `scripts/check.sh`와 AGENTS.md의 검증 명령을 가리킴). agents.md는 빌드, 테스트 명령을 AGENTS.md에 두라고 하므로 에이전트가 찾는 곳도 같습니다. 문서를 하나 더 두지 않아도 됩니다.

- **하네스에 쓰지 않는 것:** 특정 기술 스택의 명령, 파일 이름, 포트, DB 이름, 프로젝트 이름과 ID. 예시가 필요하면 자리표시자(`<project>`, `<PREFIX>-FR-NNN`)를 씁니다.
- **하네스에 남는 것:** 절차, 원칙, 판단 기준. 예: "QA는 구현과 다른 폴더, 포트, DB로 앱을 띄웁니다"
- **루트 `AGENTS.md`에 새로 두는 절 "QA 실행":** 용도별(개발, E2E, 기능 QA, 통합 검증 QA) 포트와 DB, QA DB를 만드는 명령, 앱을 띄우는 명령, 브라우저 도구 명령
- **하네스가 프로젝트에 기대하는 것:** 루트 `AGENTS.md`의 "검증 명령"과 "QA 실행", 전체 검증 명령 `scripts/check.sh`, `docs/` 아래 문서(스펙, ADR, 기술 스택, 아키텍처). 하네스 가이드가 가리키는 곳은 이것뿐입니다.
- **예외:** 하네스 ADR(`harness/decisions/`)과 `harness/progress.md`는 기록이라 그대로 둡니다. ADR은 수락 뒤 고치지 않고, `progress.md`는 옮길 때 비웁니다(ADR-0003). 가이드의 "근거" 절에 인용한 공식 문서(예: Next.js 문서)도 레퍼런스라 그대로 둡니다.

바꾸는 문서:

- `harness/roles/qa.md` "검증 루프", "재검증", "통합 검증", "도구", "근거"
- `harness/roles/README.md`, `harness/roles/code-review.md`의 예시 ID
- `.agents/skills/feature-spec/SKILL.md`, `.agents/skills/role-pm/SKILL.md`의 예시 경로
- 루트 `AGENTS.md`에 "QA 실행" 절 추가

### 결과

- 좋은 점: `harness/`를 옮길 때 가이드를 고치지 않아도 됩니다. 스택 킷을 떼어 낼 때 하네스와 스택의 경계가 분명합니다.
- 좋은 점: 포트와 DB를 한 표에서 보므로 겹침을 찾기 쉽습니다.
- 나쁜 점: QA가 절차(하네스)와 명령(AGENTS.md)을 두 곳에서 읽어야 합니다.
- 나쁜 점: 새 프로젝트는 세팅할 때 "QA 실행" 절을 채워야 합니다. 세팅 가이드에 그 항목을 더하는 것은 스택 킷을 정할 때 함께 봅니다.
- 나쁜 점: 앞으로 하네스를 고칠 때 값이 다시 섞일 수 있습니다. 기계 검사는 두지 않고, 하네스 PR마다 총괄 세션이 확인합니다.

### 확인 방법

- `git grep -E 'community|CB-|3100|8180' -- harness .agents .claude ':!harness/progress.md' ':!harness/decisions'`가 근거 절의 인용 말고는 아무것도 찾지 않습니다.
- 다음 기능 QA가 "QA 실행" 절만 보고 앱을 띄우는지 봅니다.

## 선택지별 장단점

### 하네스 가이드에 자리표시자를 쓰고 템플릿 도구가 채웁니다

- 좋은 점: QA가 한 문서만 읽습니다.
- 나쁜 점: 템플릿 도구(Copier 등)가 정해지기 전에는 값을 채울 방법이 없습니다. 하네스가 스택마다 다른 명령 형태까지 알아야 합니다.

### 실행 명령 문서를 따로 둡니다

- 좋은 점: AGENTS.md가 짧게 유지됩니다.
- 나쁜 점: 검증 명령은 AGENTS.md에, QA 명령은 다른 문서에 있어 찾는 곳이 둘이 됩니다. 에이전트 도구가 자동으로 읽지 않습니다.

### 옮길 때 사람이 고칩니다

- 좋은 점: 지금 바꿀 것이 없습니다.
- 나쁜 점: 옮길 때마다 같은 일을 하고, 빠뜨린 값은 새 프로젝트에서 틀린 명령이 됩니다.

## 참고

- [agents.md](https://agents.md): 빌드와 테스트 명령, 테스트 방법을 AGENTS.md에 둠
- [Copier, Configuring a template](https://copier.readthedocs.io/en/stable/configuring/), [Updating a project](https://copier.readthedocs.io/en/stable/updating/): 템플릿을 질문으로 채우고, 한 프로젝트에 템플릿 여러 개를 답 파일을 나눠 적용, 템플릿 개선을 `copier update`로 반영(스택 킷 추출의 배경)
- [GitHub, Creating a template repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-template-repository): 템플릿으로 만든 저장소는 템플릿과 이력이 이어지지 않음(배경)
- 이 하네스의 판단: 하네스와 프로젝트의 경계를 루트 AGENTS.md의 절 이름으로 정하는 것, 기록(ADR, progress.md)을 예외로 두는 것
- 관련: ADR-0003(하네스는 `harness/`, 프로젝트 산출물은 `docs/`), ADR-0013(QA 역할), ADR-0025(통합 검증 QA의 포트와 DB)
