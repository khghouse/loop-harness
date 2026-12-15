# 하네스 진행 기록

하네스 자체를 설계하고 다듬는 작업의 현재 상태와 남은 일.
하네스 총괄 세션이 대화를 압축하거나 새로 시작할 때 이 파일부터 읽습니다. 결정의 원본은 `harness/decisions/`, 기능의 진행 기록은 각 기능 폴더의 `progress.md`입니다.
하네스를 다른 프로젝트로 옮길 때는 이 파일을 비웁니다.

- 최종 갱신: 2026-12-15

## 현재 상태

- 샘플 프로젝트 "커뮤니티 게시판"으로 하네스를 실행하며 다듬는 중입니다.
- 처음 한 번만 하는 단계(프로젝트 스펙, 기술 스택과 ADR, 세팅, 디자인 시안, 아키텍처, 컨벤션)는 끝났습니다.
- 첫 기능 `post-reading`(CB-US-1, CB-US-2)이 기능 사이클(명세 → QA 케이스 → 구현 → 코드 리뷰 → QA 검증 → 사용자 확인)을 한 바퀴 돌았습니다. 2026-12-08 완료.
- 두 번째 기능 `member-auth`(CB-US-3, CB-US-4)가 2026-12-10에 완료됐습니다(0fd1763, 검증 대상 9ac25da). QA는 1회차(ccf7ffd)에서 차단 결함 QC-013을 찾았고, 수정 뒤 2회차(9ac25da)에서 QC-001~QC-031을 모두 통과시켰습니다. 시안 차이(QC-029, QC-030)는 사용자 결정 CB-D-021로 정했습니다. 역할 표는 PM이 종료로 바꿨고, QA worktree는 정리됐습니다.
- 세 번째 기능 `post-writing`(CB-US-5)이 2026-12-14에 사용자 확인으로 완료됐습니다(PR khghouse/loop-harness#6, 검증 대상 `b1c8d0b`). ADR-0020의 기능 PR 하나 방식을 처음 썼습니다. PR 하나, 명세 확정 커밋 `a452e3b`, 리뷰 범위 `a452e3b..81ded93`과 `81ded93..18be9a1`, 구현과 QA의 CI 확인, PR 안의 완료 처리가 모두 지켜졌습니다. PR #6 머지(34e3934) 뒤 main CI가 통과했고, PM과 QA가 브랜치와 worktree를 정리했습니다.
- 하네스 ADR은 0027까지 있습니다.
- main은 PR로만 받습니다(ADR-0019). 적용 순서: 1) 하네스 PR 머지(khghouse/loop-harness#1, #2, 2026-12-14 완료), 2) 사용자가 main ruleset 켜기(보류), 3) CI 워크플로 PR(khghouse/loop-harness#3, 2026-12-14 완료), 4) 사용자가 `check`를 필수 상태 검사로 추가(ruleset과 함께 보류), 5) CB-US-5(PR #6, 2026-12-14 머지).
- CB-US-5 명세 PR(khghouse/loop-harness#4)에서 CI가 실패했습니다. 계약 변경은 구현 없이 생성 코드와 컴파일이 맞지 않습니다. 그래서 명세와 구현을 기능 PR 하나에 담도록 바꿨습니다(ADR-0020). PR #4는 닫았습니다.
- ruleset은 사용자가 미뤘습니다(2026-12-14). 켜기 전까지 GitHub가 main push를 막지 않으므로, 에이전트는 `AGENTS.md`의 "main은 PR로만 받습니다"를 지켜야 합니다.

## 다음 기능에서 확인할 것

첫 기능을 돌리며 바꾼 규칙입니다. 다음 기능에서 실제로 효과가 있는지 봅니다.

- 코드 리뷰를 기능이 끝난 뒤 한 번만 받습니다(ADR-0016, `roles/dev.md`). 여러 시나리오에 같은 문제가 반복되는지 봅니다.
- 요구사항이나 사용자 결정의 해석을 바꾸는 판단은 PM이 사용자에게 올립니다(`roles/README.md` 에스컬레이션 기준). 첫 기능에서 PM이 혼자 정한 일이 두 번 있었습니다.
- 각 역할은 작업 단위를 마칠 때 공유 문서까지 바로 커밋합니다(`roles/README.md` 진행 기록). 첫 기능에서는 서로 미루다 아무도 커밋하지 않았습니다.
- 구현 역할은 완료 보고 전에 완료 정의를 체크합니다(`roles/dev.md`).
- QA는 디자인 시안을 로컬 웹 서버로 엽니다(`roles/qa.md`).
- 새 세션에 한국어 설정이 적용됩니다(`.claude/settings.json`의 `language`). 설정 전에 시작한 PM 세션은 영어로 보고했습니다.
- 기능이 완료되면 PM이 역할 표의 모든 행을 "종료"로 바꿉니다(`roles/pm.md` 완료 기준). 첫 기능에서는 담당이 없어 빠졌습니다.
- PM은 정해진 시점(초안 완료, 리뷰 종료, 확정, 결정 회신 전, 완료)에 커밋합니다(`roles/pm.md` 커밋 시점). member-auth PM은 이 규칙 전에 시작해 초안을 커밋하지 않았습니다.
- 역할 세션은 커밋 직후 컨텍스트 사용량을 확인하고, 60%를 넘으면 인계 내용을 출력하고 사용자에게 `/compact` 입력을 요청합니다(`roles/README.md` 컨텍스트 관리). 임계치 60%가 적당한지, `CLAUDE.md`의 `# Compact instructions`가 `@AGENTS.md`와 함께 인식되고 인자 없는 수동 `/compact`에도 적용되는지 봅니다. member-auth PM은 명세 작성과 리뷰만으로 73%(400K 중 294K)를 썼습니다.
- 역할 세션은 등록 전에 세션 이름을 `<역할> <기능 폴더 이름>`으로 바꿉니다(`roles/README.md` 진행 기록). member-auth에서 QA와 구현 세션 이름이 같아 구분할 수 없었습니다.
- 한국어 글은 사용자에게 보이는 글과 저장소 문서 모두 존댓말(합니다체)로 씁니다(AGENTS.md). member-auth 구현 세션은 중간 진행 메시지를 한다체로 써서 문체가 섞였습니다. 2026-12-10에 기존 저장소 문서도 합니다체로 바꿨습니다(조사 자료, 인용한 원문, 커밋 메시지는 제외). 역할 세션이 새로 쓰는 명세, 로그, 보고가 합니다체인지 봅니다.
- 구현은 남은 결정이 없을 때만 커밋 해시와 함께 완료를 보고하고, QA는 그 커밋으로 만든 worktree에서 다른 포트(3100, 8180)와 QA DB로 검증합니다(`roles/dev.md` 완료 보고, `roles/qa.md` 검증 루프). member-auth에서는 PM 결정이 남은 완료 보고로 QA가 검증을 시작했고, QA의 `next dev`가 구현의 E2E를 막았습니다.
- 리뷰 뒤 바뀐 코드는 이유와 상관없이 바뀐 부분만 리뷰받고, QA 재검증은 실패했던 케이스와 영향 분석으로 고른 케이스를 다시 실행합니다(ADR-0021, `roles/dev.md`, `roles/qa.md`). post-writing에서 QA 재검증 근거는 남았지만, 리뷰 뒤 CI 실패를 고친 `5d8a460`은 ADR-0017의 조건 밖이라 리뷰 없이 보고됐습니다.
- PM은 이 기능에서 하지 않기로 정한 일을 `docs/specs/<project>/follow-ups.md`에 남기고, 기능을 시작할 때 관련 항목을 사용자에게 보입니다(ADR-0022). post-writing의 QC-018 4단계와 리뷰 D1은 기능 로그에만 남았습니다.
- quickstart는 개발 DB 대신 검증 전용 DB를 씁니다(`harness/specs/feature/README.md`). post-writing 구현 세션은 개발 DB `TRUNCATE`가 권한 검사에 막혀 기존 데이터 위에서 quickstart를 돌렸습니다. 이미 끝난 세 기능의 quickstart는 개발 DB를 비우는 그대로라, 다음 PM이 그것을 베끼지 않는지 봅니다.
- 수용 시나리오에 연결한 테스트는 시나리오의 화면 이동을 사용자 조작으로 따르고, 코드 리뷰는 이동을 주소 직접 열기로 건너뛴 테스트를 T(HIGH)로 봅니다(ADR-0026, `specs/feature/README.md`, `roles/code-review.md`). post-writing QC-003은 E2E가 `page.goto("/")`로 목록을 새로 불러와 테스트, 코드 리뷰, CI를 모두 통과했습니다. P2 코드 리뷰의 "수용 시나리오와 테스트" 표에서 봅니다.
- 이 저장소는 PR 방식을 씁니다(ADR-0020, `harness/integration/pr.md`). PM이 명세 단계에 기능 브랜치와 draft PR을 만들고 명세 확정 커밋을 기록하는지, 리뷰 범위가 `<명세 확정 커밋>..HEAD`인지, 기능 PR 머지 뒤 main CI가 통과하는지, 구현과 QA가 CI 통과를 확인하는지, PM이 완료 처리를 PR 안에서 하는지 봅니다.

## 남은 작업

- `member-auth` 회고: 리뷰 뒤 코드 변경의 리뷰와 QA 재검증 범위를 ADR-0017로 정했습니다. 다른 보완점이 있는지 더 봅니다.
- CI 시간: 첫 CI(2026-12-14, khghouse/loop-harness#3 커밋 `79fc0d4`)는 `check` 4m2s, 그중 `scripts/check.sh` 3m8s. 보통은 151~194초이고, PR #8(문서만)은 Playwright 설치가 226초 걸려 384초였습니다. 문서만 바꾼 PR은 검증 단계를 건너뛰고 PR의 이전 실행은 취소하기로 했습니다(ADR-0024). 세팅 작업은 PR khghouse/loop-harness#10으로 머지됐습니다(2026-12-14, `285cc4a`). 검토 지적 두 가지(rename 감지로 코드 삭제가 가려짐, 판정 단계 실패 시 job 실패)를 반영해 `git diff --no-renames`를 쓰고 판정 단계는 실패하지 않게 썼습니다. ADR-0024 "확인 방법" 결과: 코드가 있는 PR은 전체 실행 success(run 49324239445, 49325868085, 49326699946, 판정 로그 "문서(.md)가 아닌 파일이 있어 전체를 실행합니다."). main push도 전체 실행 success(run 49327431333, `285cc4a`, 판정 로그 "pull_request가 아니라(push) 전체를 실행합니다."). 연속 push에서 앞선 run 49325067086(`68ceab6`)은 cancelled, 뒤 run 49325139994(`db378ff`)는 success였습니다. 두 push 간격이 몇 초면 앞 커밋의 run이 아예 만들어지지 않으므로, 앞 run이 in_progress일 때 push해야 cancelled를 볼 수 있습니다. 문서만 바꾼 PR은 PR khghouse/loop-harness#11 run 49328481175(`02cf2df`)에서 `check` success, 판정 외 검증 단계 모두 skipped, 판정 로그 "문서(.md)만 바뀌어 검증 단계를 건너뜁니다."였고 약 12초 걸렸습니다. ADR-0024 "확인 방법" 세 가지를 모두 확인했습니다.
- frontend 테스트 규칙 세팅(P2 전, 구현 역할, `setup/frontend-test-rules`): follow-ups의 줄 높이 토큰(D1), E2E 이동 경로, `networkidle` 세 건을 처리합니다. 하네스 총괄 조사(2026-12-15)로 `eslint-plugin-playwright`(`flat/recommended`, `e2e/**`)와 `eslint-plugin-better-tailwindcss`(`no-restricted-classes`로 임의 값 금지)를 추천했습니다. E2E 이동 경로 원칙은 프로젝트 규칙이 아니라 하네스 규칙으로 올렸습니다(ADR-0026). "세팅할 때 도구의 린트 플러그인을 함께 고른다"도 하네스 후보로 봤지만, Codex 리뷰 규칙 글과 OpenAI "Harness engineering"이 반복된 지적 뒤에 규칙을 더하라고 해 보류했습니다(ADR-0014 유지).
- `post-writing` 회고 남은 항목: PR #6에서 CI가 12번 돌았고 대부분 문서만 바꾼 커밋이었습니다. 연속 push의 이전 실행 취소는 ADR-0024로 해결했습니다. 코드 리뷰 2회차 기록은 E2E를 "프로덕션 빌드"라고 했지만 실제로는 `npm run dev`입니다(`frontend/playwright.config.ts`).
- 통합 검증: CB-US-5로 P1 기능이 모두 끝나 처음 합니다(`roles/qa.md` "통합 검증"). PR 방식의 절차는 ADR-0023(`integration/pr.md` "통합 검증"): 기록은 `qa/p1` 문서 전용 PR, 결함은 `fix/<주제>` PR마다. main에 PR 밖 커밋이 없는지, `qa/p1` PR이 문서만인지, 수정마다 수정 base와 리뷰 범위가 남는지 봅니다. 통합 검증 중에도 기능 개발을 이어 가고, 결함 수정은 `fix-<주제>` worktree에서, 재검증은 최신 main으로 합니다(ADR-0025). worktree에서 `scripts/check.sh`를 돌리려면 세팅 작업(`compose.yaml` 프로젝트 이름 고정, `scripts/check.sh` 잠금)이 먼저 머지돼야 합니다. P1 통합 검증은 2026-12-15에 통과했습니다(PR khghouse/loop-harness#12, 머지 `1e09cb7`, 검증 대상 `837d482`). 교차 흐름 3건과 기능별 회귀 25건이 모두 통과했고 결함은 없었습니다. ADR-0025 전에 시작해 포트 3100, 8180과 `community_board_qa`를 썼습니다. ADR-0025의 세팅 작업(`compose.yaml` 프로젝트 이름 고정, `scripts/check.sh` 잠금)은 PR khghouse/loop-harness#14로 머지됐습니다(2026-12-15, `78e3b39`). 하네스 총괄 세션이 diff를 검토했고 지적은 없었습니다.
- 스택 킷: 다음 프로젝트가 같은 기술 스택(Go, Next.js, PostgreSQL)을 쓰면 세팅을 다시 하지 않도록, 하네스와 스택 킷을 템플릿으로 떼어 내려 합니다(사용자 요청, 2026-12-15). 조사 결과 Copier가 맞습니다. 질문으로 값을 채우고, 답 파일을 나눠 한 프로젝트에 템플릿 여러 개를 적용하며, `copier update`로 템플릿 개선을 반영합니다. 순서: 1) 하네스 가이드에서 스택과 프로젝트의 값을 뺌(ADR-0027, 명령과 값은 루트 AGENTS.md "QA 실행"), 2) 층 경계(하네스, 스택, 프로젝트)와 템플릿 변수(프로젝트 이름, Go 모듈 경로, DB 이름, 포트), 세팅 가이드의 "같은 스택이면 킷 적용" 분기를 ADR로 정함, 3) frontend 테스트 규칙 세팅이 머지된 뒤 킷을 추출하고, 기본 답으로 만든 프로젝트에서 `scripts/check.sh`를 돌리는 CI를 둠. 확인하지 못한 것: 한 프로젝트에 템플릿 여러 개를 적용하는 Copier 기능은 문서 요약으로만 봤습니다.
- 루트 `README.md` 갱신: 세팅, 구현, QA, 코드 리뷰, 컨벤션, 아키텍처 문서, 통합 방식(`harness/integration/`), CI, 후속 일 목록, ADR-0011~0022를 반영합니다.
- 조사 자료 이동: `reports/`, `research_notes/`를 `docs/references/research/`로 옮깁니다(ADR-0004).
- "레퍼런스 우선" 원칙을 AGENTS.md에 넣을지 정합니다.
- 역할별 모델 표 아티팩트(https://claude.ai/artifact/5tri4THdvTXYTgYC5XG1kb)를 지금 QA 구조(세션 하나가 케이스 작성과 검증)에 맞게 고칩니다.
- 명세 리뷰어의 effort를 medium과 high로 비교하고, 서브에이전트 `effort` 필드가 실제로 적용되는지 확인합니다.
- Codex CLI를 다시 설치하고(Node 26 환경), Codex에서 같은 절차가 도는지 확인합니다.
- 보류: hook과 Stop 게이트, 원격 저장소의 남은 클라우드 브랜치 정리.

## 역할별 모델 설정

| 역할 | 모델 | effort |
|---|---|---|
| PM, 명세 작성 | Opus 5.5 | medium |
| 명세 리뷰 (서브에이전트) | Opus 5.5 | medium |
| 구현, 세팅 | Opus 5.5 | high |
| 코드 리뷰 (서브에이전트) | Opus 5.5 | high |
| QA | Sonnet 5.5 | medium. 너무 쉽게 통과시키면 Opus로 올려 비교합니다 |
| 하네스 총괄 | Opus 5.5 | medium |

## 일하는 방식

- 설계를 제안하기 전에 레퍼런스(공식 문서, 표준, 업계 사례)를 먼저 조사하고 근거를 댑니다. 근거가 없는 부분은 "자체 판단"으로 구분합니다.
- 하네스 변경은 초안과 추천 이유를 함께 보이고, 사용자가 정하면 반영합니다. 결정은 ADR로 남깁니다.
- 역할 세션의 작업은 그 역할에게 맡깁니다. 총괄 세션은 검토하고, 결정과 요청을 세션 간 메시지로 전합니다. 결정을 전할 때는 사용자의 말을 그대로 옮깁니다.
- 하네스 변경은 `harness/<주제>` 브랜치에 커밋하고 PR로 올립니다. 머지는 사용자가 합니다. 역할 세션이 공유 체크아웃을 쓰는 중이면 체크아웃의 브랜치를 바꾸지 않고 worktree에서 작업합니다.
- 커밋은 사용자가 지시하면 합니다. 브랜치 push와 PR 생성도 사용자가 지시하면 합니다. main에는 push하지 않습니다.
- 실행 결과는 역할의 보고를 그대로 믿지 않고 저장소와 검증 명령으로 다시 확인합니다.

## 참고 위치

- 프로젝트 스펙 실행 결과와 기대 결과 체크리스트(저장소 밖): `../loop-harness-answer-key/`
- 업계 조사 보고서: `reports/` (이동 예정)
- 역할 세션은 각 기능의 `progress.md` 역할 표에 이름과 ID가 있습니다.
