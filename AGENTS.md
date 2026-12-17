- 한국어로 쓰는 글은 모두 존댓말(합니다체)로 씁니다. 사용자에게 보이는 글(중간 진행 메시지, 질문, 최종 보고)과 저장소 문서(가이드, 명세, 로그, ADR, 스킬과 서브에이전트 지시문)가 모두 해당합니다. 한 줄짜리 진행 메시지도 같습니다. 표 칸과 목록 항목처럼 문장이 아닌 글은 명사로 끝내도 됩니다. 커밋 메시지는 아래 커밋 메시지 규칙을 따릅니다. 조사 자료(`research_notes/`, `reports/`)와 인용한 원문은 그대로 둡니다. 코드, 명령, 경로, 오류 메시지도 원문 그대로 둡니다.
- 기획서로 프로젝트 스펙을 작성하거나 갱신할 때는 `harness/specs/project/README.md`를 따릅니다.
- 프로젝트 스펙의 시나리오로 기능 명세를 작성하거나 갱신할 때는 `harness/specs/feature/README.md`를 따릅니다.
- 역할(PM, 구현, QA)을 맡은 세션은 `harness/roles/README.md`와 자기 역할 가이드를 따릅니다.
- 결정을 ADR로 기록할 때는 `harness/decisions/README.md`를 따릅니다.
- PR 방식을 씁니다. 명세와 구현 커밋을 반영할 때는 `harness/integration/pr.md`를 따릅니다. 통합 방식의 공통 규칙은 `harness/integration/README.md`에 있습니다.
- main은 PR로만 받습니다. main에 직접 커밋하거나 push하지 않습니다. 하네스 변경도 `harness/<주제>` 브랜치와 PR로 올립니다(harness ADR-0019, ADR-0020).
- 기술 스택 문서(`docs/tech-stack.md`)를 작성하거나 갱신할 때는 `harness/tech-stack/README.md`를 따릅니다.
- 저장소의 전체 구조와 불변 조건은 `docs/architecture.md`에 있습니다. 작성하거나 갱신할 때는 `harness/architecture/README.md`를 따릅니다.
- 코드 컨벤션은 패키지마다 그 폴더의 `AGENTS.md`에 있습니다. 작성하거나 갱신할 때는 `harness/conventions/README.md`를 따릅니다.
- 컨텍스트 관리: 모든 세션(역할 세션과 하네스 총괄 세션 포함)은 커밋한 직후 컨텍스트 사용량을 확인합니다. 60%를 넘었으면 인계 내용을 복사하기 쉽게 코드 블록 하나로 출력하고, 사용자에게 `/compact` 입력을 요청합니다. 인계 내용: 맡은 역할과 대상 폴더, 다음 할 일, 문서에 아직 없는 판단. `/compact` 명령 문구를 만들어 주지 않습니다. 긴 문구는 붙여 넣으면 명령으로 실행되지 않습니다. 사용량은 도구가 주는 기능으로 확인합니다(예: Claude 데스크톱 앱의 `mcp__ccd_session_mgmt__get_usage`. 도구 목록에 바로 없으면 도구 검색으로 불러옵니다). 그런 기능이 없을 때만 사용자에게 묻습니다.
- 커밋 메시지: Conventional Commits 타입은 쓰되 scope는 붙이지 않습니다(`feat:`, `docs:`). 제목은 한국어로 씁니다. 본문 리스트는 한 단계로만 씁니다. 가운뎃점(·)을 쓰지 않습니다.

## 검증 명령

- 전체 검증: `scripts/check.sh`. 모든 검증을 차례로 실행하고, exit code 0이면 통과입니다. 완료 판정은 이 명령의 exit code로 합니다. 한 번에 하나만 실행됩니다. 다른 실행(다른 worktree 포함)이 있으면 끝날 때까지 기다리고, 잠금을 잡은 프로세스가 없으면 잠금(`$(git rev-parse --git-common-dir)/check.lock`)을 지우고 진행합니다(harness ADR-0025).
- CI: `.github/workflows/check.yml`이 main으로 가는 PR과 main push에서 `scripts/check.sh`를 실행합니다(job `check`). 실패하면 Playwright 보고서가 artifact `playwright-report`로 올라갑니다. 문서(`.md`)만 바꾼 PR과 그 머지로 생긴 main push는 검증 단계를 건너뜁니다. 같은 PR에 연달아 push하면 이전 실행은 취소됩니다(harness ADR-0024, ADR-0029).
- 필요한 것: Docker 데몬, Go(`backend/go.mod`), Node.js(`.node-version`, fnm), Playwright 브라우저(`cd frontend && npx playwright install chromium`).
- DB: `docker compose up -d --wait`. 개발 DB `community_board`, 테스트 DB `community_board_test`(`go test`), E2E DB `community_board_e2e`(Playwright). 테스트 DB와 E2E DB는 `scripts/check.sh`가 만듭니다. `compose.yaml`의 `name: loop-harness`로 어느 worktree에서 실행해도 같은 컨테이너와 볼륨을 씁니다(harness ADR-0025).
- 코드 생성: `cd backend && go generate ./...`, `cd frontend && npm run generate:api`. 생성된 코드는 고치지 않고 원본(계약, SQL)을 고친 뒤 다시 생성해 커밋합니다.
- Go 개발 도구(sqlc, goose, oapi-codegen, golangci-lint)는 `backend/`에서 `go tool -modfile=tools.mod <도구>`로 실행합니다.
- 부분 검증: 백엔드 `cd backend && go tool -modfile=tools.mod golangci-lint run ./... && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board_test go test -count=1 ./...`(테스트 DB를 쓰므로 캐시를 끕니다), 프론트엔드 `cd frontend && npm run lint && npm test`, E2E `cd frontend && npx playwright test`.
- 실행: 백엔드 `cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board go run ./cmd/server`(8080), 프론트엔드 `cd frontend && npm run dev`(3000, `/api`를 8080으로 넘깁니다).

## QA 실행

QA 역할이 검증용 worktree에서 앱을 띄울 때 씁니다(`harness/roles/qa.md`, harness ADR-0027). 구현 역할의 개발 서버, E2E와 겹치지 않게 포트와 DB를 따로 씁니다.

| 용도 | 백엔드 | 프론트엔드 | DB |
|---|---|---|---|
| 개발 | 8080 | 3000 | `community_board` |
| E2E(`scripts/check.sh`) | 18080 | 13000 | `community_board_e2e` |
| 기능 QA | 8180 | 3100 | `community_board_qa` |
| 통합 검증 QA | 8280 | 3200 | `community_board_qa_<묶음>` |

- 의존성: worktree의 `frontend`에서 `npm ci`.
- QA DB: 없으면 `docker compose exec -T db createdb -U community_board <DB>`로 만들고, worktree의 `backend`에서 `go tool -modfile=tools.mod goose -dir db/migrations postgres <DB URL> up`. DB URL은 `postgres://community_board:community_board@localhost:5432/<DB>`.
- 앱: 백엔드 `DATABASE_URL=<DB URL> PORT=<백엔드 포트> APP_ORIGIN=http://localhost:<프론트엔드 포트> go run ./cmd/server`, 프론트엔드 `API_ORIGIN=http://localhost:<백엔드 포트> npm run dev -- --port <프론트엔드 포트>`. `APP_ORIGIN`이 프론트엔드 주소와 다르면 POST가 403이 됩니다.
- 폰트: 새 worktree에서 프론트엔드가 Google 폰트를 받지 못해 500을 내면, 프론트엔드 명령 앞에 `NEXT_TURBOPACK_EXPERIMENTAL_USE_SYSTEM_TLS_CERTS=1`을 붙입니다. Turbopack이 시스템 인증서를 쓰게 합니다.
- 브라우저: `frontend/`에서 `npx playwright cli -s=qa <명령>`. 사용법은 `frontend/node_modules/playwright-core/lib/tools/skills/playwright-cli/SKILL.md`.
- 디자인 시안 서버는 위 포트와 겹치지 않는 8765를 씁니다.
