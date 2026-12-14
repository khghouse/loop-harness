#!/usr/bin/env bash
# 검증 명령. 모든 검증을 차례로 실행하고, 하나라도 실패하면 0이 아닌 exit code로 끝난다.
# 필요한 것: Docker 데몬, Go, Node.js(.node-version), Playwright 브라우저(npx playwright install chromium)
set -euo pipefail
cd "$(dirname "$0")/.."

# 한 번에 하나만 실행합니다. E2E 포트와 테스트 DB, E2E DB를 함께 쓰기 때문입니다(harness ADR-0025).
# 잠금은 모든 worktree가 함께 보는 git 공통 디렉터리에 둡니다. 심볼릭 링크의 대상이 잠금을 잡은 PID입니다.
# shortcut: PID가 재사용되면 그 프로세스가 끝날 때까지 기다립니다. 함께 실행되는 쪽으로는 틀리지 않습니다.
LOCK="$(git rev-parse --git-common-dir)/check.lock"
release_lock() { [ "$(readlink "$LOCK" 2>/dev/null)" = "$$" ] && rm -f "$LOCK"; return 0; }
waiting=""
until ln -s "$$" "$LOCK" 2>/dev/null; do
  holder="$(readlink "$LOCK" 2>/dev/null)" || continue
  if [ -n "$holder" ] && kill -0 "$holder" 2>/dev/null; then
    [ -n "$waiting" ] || echo "다른 scripts/check.sh 실행(PID $holder)이 끝나기를 기다립니다: $LOCK"
    waiting=1
    sleep 2
  else
    echo "잠금을 잡은 프로세스(PID $holder)가 없어 남은 잠금을 지웁니다: $LOCK"
    [ "$(readlink "$LOCK" 2>/dev/null)" = "$holder" ] && rm -f "$LOCK"
  fi
done
trap release_lock EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

DB_BASE="postgres://community_board:community_board@localhost:5432"
DEV_DATABASE_URL="${DEV_DATABASE_URL:-$DB_BASE/community_board}"
TEST_DATABASE_URL="${TEST_DATABASE_URL:-$DB_BASE/community_board_test}"
E2E_DATABASE_URL="${E2E_DATABASE_URL:-$DB_BASE/community_board_e2e}"

step() { printf '\n==> %s\n' "$*"; }
gotool() { (cd backend && go tool -modfile=tools.mod "$@"); }
gen_hash() { find backend/internal/api backend/internal/db frontend/lib/api -type f -print0 | sort -z | xargs -0 shasum; }

step "PostgreSQL 기동"
docker compose up -d --wait --quiet-pull
# 테스트 DB와 E2E DB는 여기서만 만듭니다. compose.yaml에는 bind mount를 두지 않습니다(harness ADR-0025).
for name in community_board_test community_board_e2e; do
  exists="$(docker compose exec -T db psql -U community_board -d community_board -tAc "SELECT 1 FROM pg_database WHERE datname = '$name'")"
  [ "$exists" = "1" ] || docker compose exec -T db createdb -U community_board "$name"
done

step "프론트엔드 의존성"
[ -d frontend/node_modules ] || (cd frontend && npm ci)

step "생성 코드가 원본(계약, SQL)과 맞는지 확인 (docs ADR-0004)"
before="$(gen_hash)"
(cd backend && go generate ./...)
(cd frontend && npm run generate:api)
if [ "$before" != "$(gen_hash)" ]; then
  echo "생성 코드가 원본과 달랐다. 다시 생성된 파일을 확인하고 커밋한다." >&2
  exit 1
fi

step "백엔드 의존성 정리 확인"
(cd backend && go mod tidy -diff)

step "백엔드 린트 (golangci-lint: gofmt, govet 포함)"
gotool golangci-lint run ./...

step "마이그레이션 (개발 DB, 테스트 DB, E2E DB)"
if ls backend/db/migrations/*.sql >/dev/null 2>&1; then
  for url in "$DEV_DATABASE_URL" "$TEST_DATABASE_URL" "$E2E_DATABASE_URL"; do
    gotool goose -dir db/migrations postgres "$url" up
  done
else
  echo "마이그레이션 파일이 없어 건너뛴다 (goose는 파일이 없으면 실패한다)"
fi

step "백엔드 테스트와 빌드"
# 테스트 캐시는 DB 상태와 마이그레이션 변경을 감지하지 못하므로 끈다.
(cd backend && DATABASE_URL="$TEST_DATABASE_URL" go test -count=1 ./... && go build ./...)

step "프론트엔드 린트와 타입 검사"
# PageProps 등 라우트 타입은 .next/에 생성되므로 타입 검사 전에 만든다.
(cd frontend && npm run lint && npx next typegen && npx tsc --noEmit)

step "프론트엔드 단위 테스트"
(cd frontend && npm test)

step "프론트엔드 빌드"
(cd frontend && npm run build)

step "E2E 테스트"
(cd frontend && E2E_DATABASE_URL="$E2E_DATABASE_URL" npx playwright test)

step "모든 검증 통과"
