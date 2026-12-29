# 프로젝트 결정 기록 (ADR)

작성 규칙은 `harness/decisions/README.md`를 따릅니다.

| 번호 | 제목 | 상태 | 날짜 |
|---|---|---|---|
| [0001](0001-repository-and-languages.md) | 모노레포에 Go 백엔드와 Next.js 프론트엔드를 둡니다 | accepted | 2026-11-27 |
| [0002](0002-data-storage.md) | PostgreSQL에 sqlc와 pgx로 접근하고, goose로 마이그레이션합니다 | accepted | 2026-11-27 |
| [0003](0003-authentication.md) | 서버 세션과 쿠키로 인증합니다 | accepted | 2026-11-27 |
| [0004](0004-api-contract.md) | API 계약을 OpenAPI 3.1로 먼저 쓰고, 양쪽 코드를 생성합니다 | accepted | 2026-11-27 |
| [0005](0005-testing-and-lint.md) | 테스트는 go test, Vitest, Playwright로, 린트는 golangci-lint와 ESLint로 합니다 | accepted | 2026-11-27 |
| [0006](0006-oapi-codegen-runtime-dependency.md) | oapi-codegen 생성 코드가 쓰는 runtime 모듈을 런타임 의존성으로 허용합니다 | accepted | 2026-11-28 |
| [0007](0007-sqlc-only-rule-scope.md) | "DB 접근은 sqlc 생성 코드로만" 규칙은 애플리케이션 코드에만 적용합니다 | accepted | 2026-11-28 |
| [0008](0008-password-hashing.md) | 비밀번호는 Argon2id로 해시해 저장하고, golang.org/x/crypto를 런타임 의존성으로 허용합니다 | accepted | 2026-12-09 |
| [0009](0009-session-lifetime.md) | 로그인 세션은 만든 뒤 24시간에 끝납니다 | accepted | 2026-12-09 |
| [0010](0010-eslint-playwright-and-tailwind-plugins.md) | 프론트엔드 린트에 eslint-plugin-playwright와 eslint-plugin-better-tailwindcss를 더합니다 | accepted | 2026-12-15 |
| [0011](0011-security-checks.md) | 보안 검사로 gosec과 govulncheck, npm audit을 더합니다 | accepted | 2026-12-29 |
| [0012](0012-npm-minimum-release-age.md) | npm 패키지는 배포된 지 7일이 지난 버전만 새로 설치합니다 | accepted | 2026-12-30 |
