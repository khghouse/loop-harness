- 사용자에게 보이는 모든 글(중간 진행 메시지, 질문, 최종 보고)은 한국어 존댓말(합니다체)로 쓴다. 한 줄짜리 진행 메시지도 같다. 저장소 문서(가이드, 명세, 로그, 커밋 메시지)는 기존 문체(한다체)를 따른다. 코드, 명령, 경로, 오류 메시지는 원문 그대로 둔다.
- 기획서로 프로젝트 스펙을 작성하거나 갱신할 때는 `harness/specs/project/README.md`를 따른다.
- 프로젝트 스펙의 시나리오로 기능 명세를 작성하거나 갱신할 때는 `harness/specs/feature/README.md`를 따른다.
- 역할(PM, 구현, QA)을 맡은 세션은 `harness/roles/README.md`와 자기 역할 가이드를 따른다.
- 결정을 ADR로 기록할 때는 `harness/decisions/README.md`를 따른다.
- 기술 스택 문서(`docs/tech-stack.md`)를 작성하거나 갱신할 때는 `harness/tech-stack/README.md`를 따른다.
- 저장소의 전체 구조와 불변 조건은 `docs/architecture.md`에 있다. 작성하거나 갱신할 때는 `harness/architecture/README.md`를 따른다.
- 코드 컨벤션은 패키지마다 그 폴더의 `AGENTS.md`에 있다. 작성하거나 갱신할 때는 `harness/conventions/README.md`를 따른다.
- 커밋 메시지: Conventional Commits 타입은 쓰되 scope는 붙이지 않는다(`feat:`, `docs:`). 제목은 한국어로 쓴다. 본문 리스트는 한 단계로만 쓴다. 가운뎃점(·)을 쓰지 않는다.

## 검증 명령

- 전체 검증: `scripts/check.sh`. 모든 검증을 차례로 실행하고, exit code 0이면 통과다. 완료 판정은 이 명령의 exit code로 한다.
- 필요한 것: Docker 데몬, Go(`backend/go.mod`), Node.js(`.node-version`, fnm), Playwright 브라우저(`cd frontend && npx playwright install chromium`).
- DB: `docker compose up -d --wait`. 개발 DB `community_board`, 테스트 DB `community_board_test`(`go test`), E2E DB `community_board_e2e`(Playwright). 이미 있는 볼륨에 없는 DB는 `scripts/check.sh`가 만든다.
- 코드 생성: `cd backend && go generate ./...`, `cd frontend && npm run generate:api`. 생성된 코드는 고치지 않고 원본(계약, SQL)을 고친 뒤 다시 생성해 커밋한다.
- Go 개발 도구(sqlc, goose, oapi-codegen, golangci-lint)는 `backend/`에서 `go tool -modfile=tools.mod <도구>`로 실행한다.
- 부분 검증: 백엔드 `cd backend && go tool -modfile=tools.mod golangci-lint run ./... && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board_test go test -count=1 ./...`(테스트 DB를 쓰므로 캐시를 끈다), 프론트엔드 `cd frontend && npm run lint && npm test`, E2E `cd frontend && npx playwright test`.
- 실행: 백엔드 `cd backend && DATABASE_URL=postgres://community_board:community_board@localhost:5432/community_board go run ./cmd/server`(8080), 프론트엔드 `cd frontend && npm run dev`(3000, `/api`를 8080으로 넘긴다).
