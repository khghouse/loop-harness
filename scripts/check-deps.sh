#!/usr/bin/env bash
# 의존성에 알려진 취약점이 있는지 확인한다 (docs ADR-0011).
# 외부 취약점 DB에 물어보므로 같은 코드도 날짜에 따라 결과가 달라진다. 그래서 scripts/check.sh에 넣지 않는다.
set -uo pipefail
cd "$(dirname "$0")/.."

status=0

printf '\n==> 백엔드 의존성과 Go 표준 라이브러리 (govulncheck: 우리 코드가 부르는 취약점만 실패)\n'
(cd backend && go tool -modfile=tools.mod govulncheck ./...) || status=1

printf '\n==> 프론트엔드 의존성 (npm audit: high 이상만 실패)\n'
(cd frontend && npm audit --package-lock-only --audit-level=high) || status=1

exit "$status"
