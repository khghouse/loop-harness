# 명령

검증, 실행, QA에 쓰는 명령의 원본입니다. 다른 문서에 같은 명령을 옮겨 적지 않습니다.

## 검증 명령

- 전체 검증: `scripts/check.sh`. 모든 검증을 차례로 실행하고, exit code 0이면 통과입니다. 완료 판정은 이 명령의 exit code로 합니다. 한 번에 하나만 실행됩니다. 다른 실행(다른 worktree 포함)이 있으면 끝날 때까지 기다리고, 잠금을 잡은 프로세스가 없으면 잠금(`$(git rev-parse --git-common-dir)/check.lock`)을 지우고 진행합니다(harness ADR-0025).
- CI: `.github/workflows/check.yml`이 main으로 가는 PR과 main push에서 `scripts/check.sh`를 실행합니다(job `check`). 실패하면 Playwright 보고서가 artifact `playwright-report`로 올라갑니다. 문서(`.md`)만 바꾼 PR과 그 머지로 생긴 main push는 검증 단계를 건너뜁니다. 같은 PR에 연달아 push하면 이전 실행은 취소됩니다(harness ADR-0024, ADR-0029).
- 의존성 검사: `scripts/check-deps.sh`. 알려진 취약점이 있으면 실패합니다. 의존성을 바꾸면 실행합니다. CI는 의존성 파일이 바뀐 PR에서만 `.github/workflows/dependencies.yml`로 실행합니다. 외부 취약점 DB를 쓰므로 `scripts/check.sh`에 넣지 않습니다(docs ADR-0011).
- npm 패키지 추가와 갱신: `frontend/`에서 `npm install <패키지>`. 배포된 지 7일이 지난 버전만 설치됩니다. `ETARGET` 오류가 나거나 버전을 지정한 설치가 멈춰 있으면 옵션으로 끄지 않고 `frontend/.npmrc`의 안내를 따릅니다(docs ADR-0012).
- 필요한 것: Docker 데몬, Go(`backend/go.mod`), Node.js(`.node-version`, fnm), Playwright 브라우저(`cd frontend && npx playwright install chromium`).
- DB: `docker compose up -d --wait`. 개발 DB `community_board`, 테스트 DB `community_board_test`(`go test`), E2E DB `community_board_e2e`(Playwright). 테스트 DB와 E2E DB는 `scripts/check.sh`가 만듭니다. `compose.yaml`의 `name`으로 어느 worktree에서 실행해도 같은 컨테이너와 볼륨을 씁니다(harness ADR-0025).
- 코드 생성: `cd backend && go generate ./...`, `cd frontend && npm run generate:api`. 생성된 코드는 고치지 않고 원본(계약, SQL)을 고친 뒤 다시 생성해 커밋합니다.
- Go 개발 도구(sqlc, goose, oapi-codegen, golangci-lint, govulncheck)는 `backend/`에서 `go tool -modfile=tools.mod <도구>`로 실행합니다.
- 부분 검증: 백엔드 `cd backend && go tool -modfile=tools.mod golangci-lint run ./... && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board_test go test -count=1 ./...`(테스트 DB를 쓰므로 캐시를 끕니다), 프론트엔드 `cd frontend && npm run lint && npm test`, E2E `cd frontend && npm run build && npx playwright test`(프로덕션 서버로 확인하는 테스트가 있어 빌드가 먼저입니다. 빌드가 오래됐으면 예전 화면을 검사합니다).
- 실행: 백엔드 `cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board go run ./cmd/server`(8080), 프론트엔드 `cd frontend && npm run dev`(3000, `/api`를 8080으로 넘깁니다).

## QA 실행

QA 역할이 검증용 worktree에서 앱을 띄울 때 씁니다(`harness/roles/qa.md`, harness ADR-0027). 구현 역할의 개발 서버, E2E와 겹치지 않게 포트와 DB를 따로 씁니다.

| 용도 | 백엔드 | 프론트엔드 | DB |
|---|---|---|---|
| 개발 | 8080 | 3000 | `community_board` |
| E2E(`scripts/check.sh`) | 18080 | 13000, 13001(프로덕션 빌드) | `community_board_e2e` |
| 기능 QA | 8180 | 3100 | `community_board_qa` |
| 통합 검증 QA | 8280 | 3200 | `community_board_qa_<묶음>` |

- 의존성: worktree의 `frontend`에서 `npm ci`.
- QA DB: 없으면 `docker compose exec -T db createdb -U community_board <DB>`로 만들고, worktree의 `backend`에서 `go tool -modfile=tools.mod goose -dir db/migrations postgres <DB URL> up`. DB URL은 `postgres://community_board:community_board@localhost:5432/<DB>`.
- 앱: 백엔드 `DATABASE_URL=<DB URL> PORT=<백엔드 포트> APP_ORIGIN=http://localhost:<프론트엔드 포트> go run ./cmd/server`, 프론트엔드 `API_ORIGIN=http://localhost:<백엔드 포트> npm run dev -- --port <프론트엔드 포트>`. `APP_ORIGIN`은 서버가 상태를 바꾸는 요청의 `Origin`을 확인할 때 쓰는 값입니다. 이 확인을 구현한 뒤에는 프론트엔드 주소와 다르면 POST가 403이 됩니다.
- 폰트: `next/font/google`을 쓰는 프론트엔드가 Google 폰트를 받지 못해 500을 내거나 빌드에 실패하면, 프론트엔드 명령 앞에 `NEXT_TURBOPACK_EXPERIMENTAL_USE_SYSTEM_TLS_CERTS=1`을 붙입니다. Turbopack이 시스템 인증서를 쓰게 합니다.
- 브라우저: `frontend/`에서 `npx playwright cli -s=qa <명령>`. 사용법은 `frontend/node_modules/playwright-core/lib/tools/skills/playwright-cli/SKILL.md`.
- 디자인 시안 서버는 위 포트와 겹치지 않는 8765를 씁니다.
