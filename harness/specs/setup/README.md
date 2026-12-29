# 프로젝트 세팅 가이드

기능을 만들기 전에 프로젝트 공통 뼈대를 세우는 방법.
세팅은 기능이 아닙니다. 사용자 시나리오, 데이터 모델, API 계약이 없고, 맞는지는 문서 리뷰가 아니라 실제 실행이 판정합니다.

## 언제 하는가

- 기술 스택 ADR과 `docs/tech-stack.md`가 정해진 뒤, 첫 기능 명세를 쓰기 전
- 공통 도구를 바꾸거나 더할 때

## 누가 하는가

구현 역할(`harness/roles/dev.md`)이 계획을 쓰고, 사용자의 확인을 받은 뒤 실행합니다. 브랜치와 반영은 통합 방식의 "세팅 작업"(`harness/integration/README.md`)을 따릅니다.

## 스택 킷이 있는 경우

기술 스택 ADR이 정한 스택과 같은 스택 킷이 있으면, 뼈대를 직접 만들지 않고 킷에서 가져옵니다(harness ADR-0030).

| 스택 | 킷 | 답 파일 |
|---|---|---|
| Go, Next.js, PostgreSQL | `https://github.com/khghouse/go-nextjs-template` | `.copier-answers.stack.yml` |

1. 저장소 루트에서 `copier copy <킷 주소> .`를 실행합니다. 질문의 답(프로젝트 slug, DB, 포트)은 사용자에게 확인합니다. 같은 컴퓨터에서 도는 다른 프로젝트와 포트가 겹치지 않게 합니다.
2. 아래 "완료 정의"를 확인합니다. `plan.md`에는 킷의 주소와 버전, 킷과 다르게 한 것만 적습니다.
3. 킷의 파일은 프로젝트에서 고쳐도 됩니다. 다른 프로젝트에도 필요한 개선은 킷 저장소에서 고치고 `copier update --answers-file .copier-answers.stack.yml`로 받습니다.

맞는 킷이 없으면 아래 규칙대로 직접 세팅합니다.

## 위치

| 파일 | 내용 |
|---|---|
| `docs/specs/<project>/setup/plan.md` | 저장소 구성, 도구와 버전의 원본, 디렉터리 구조, 검증 명령 |
| `docs/specs/<project>/setup/tasks.md` | 작업과 완료 정의. 형식은 기능 명세의 `tasks.md`에서 시나리오 단계를 뺀 것 |
| `docs/specs/<project>/setup/progress.md` | 역할 표와 로그. 서식은 `harness/specs/feature/progress.md` |

## 규칙

- `docs/tech-stack.md`와 수락된 ADR에 있는 기술만 씁니다. 없는 기술이 필요하면 먼저 ADR을 씁니다.
- 도구를 하나 설정할 때마다 실제로 실행해 확인합니다. 확인한 명령과 결과를 로그에 남깁니다.
- 기능 코드는 만들지 않습니다. 테이블, API 경로, 화면은 기능 명세에서 만듭니다.
- 도구가 만들어 내는 지시 파일(예: `create-next-app`의 `frontend/AGENTS.md`)은 루트 AGENTS.md와 충돌하지 않게 정리합니다.
- 계획 문서는 리뷰어 서브에이전트에게 맡기지 않습니다. 판정은 완료 정의의 실행 결과로 합니다.
- 인증, 권한, 외부 입력 처리, 비밀값, 의존성, CI 워크플로를 바꾸면 코드 리뷰를 받습니다(`harness/roles/code-review.md` "세팅 작업의 리뷰", harness ADR-0032).

## 완료 정의

- [ ] 빈 상태에서 검증 명령이 exit code 0으로 끝납니다. 예: 빈 서버가 뜨고, 빈 화면이 뜨고, 코드 생성, 린트, 테스트가 통과합니다
- [ ] 검증 명령을 `docs/commands.md`에 적었습니다
- [ ] `docs/tech-stack.md`의 "뼈대 생성 시 확정" 버전을 실제 버전으로 바꾸고, 버전의 원본을 의존성 파일로 바꿨습니다
- [ ] 보안에 닿는 변경이 있으면 코드 리뷰를 받고 처리했습니다. 없으면 없다고 로그에 적었습니다
- [ ] 위 항목마다 실행한 명령과 출력을 증거로 남겼습니다
- [ ] 사용자가 확인했습니다

## 근거

- 첫 기능 `post-reading`의 1차 명세 작성에서, 리뷰 3회차 지적 10건 중 8건이 세팅과 도구 명령에 관한 것이었습니다. 문서로는 판정할 수 없고 실행해야 아는 영역입니다 (harness ADR-0011).
- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents): 첫 세션에서 환경(`init.sh`)을 따로 준비합니다
- 이 하네스의 판단: 세팅을 기능에서 분리. Spec Kit은 세팅을 첫 기능의 Setup 단계에 둡니다
