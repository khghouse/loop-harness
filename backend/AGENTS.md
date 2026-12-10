# backend

- 루트 `AGENTS.md`의 규칙을 함께 따릅니다.
- 기준: [Google Go Style Guide](https://google.github.io/styleguide/go/guide)(가이드가 기준, 결정과 모범 사례는 참고)와 [Go Code Review Comments](https://go.dev/wiki/CodeReviewComments). 포맷과 기계 검사는 gofmt와 golangci-lint가 판정합니다.
- 아래는 기준 가이드가 정하지 않았거나, 이 프로젝트가 따로 정한 것입니다. 작성 규칙은 `harness/conventions/README.md`.

## 패키지 역할

- `cmd/server`: 설정을 읽고 조립해 서버를 띄웁니다. 로직을 두지 않습니다.
- `internal/api`: oapi-codegen 생성 코드. 고치지 않습니다. 원본은 `docs/specs/<project>/contracts/`.
- `internal/db`: sqlc 생성 코드. 고치지 않습니다. 원본은 `db/queries/*.sql`, `db/migrations/*.sql`.
- `internal/server`: 생성된 서버 인터페이스의 구현. 리소스마다 파일 하나(`posts.go`, `posts_test.go`).
- `internal/testdb`: 테스트에서만 쓰는 DB 도우미.
- 위 역할에 맞지 않을 때만 새 패키지를 만듭니다.
- 서비스 계층을 따로 두지 않습니다. 핸들러가 sqlc `Queries`를 직접 부릅니다.
- 한 요청에서 쿼리 여러 개를 트랜잭션으로 묶어야 하거나 도메인 로직이 핸들러 하나를 넘어서면, 계층이 아니라 `internal/<도메인>` 패키지로 뺍니다.

## 규칙

- 오류 응답은 계약의 `Error` JSON으로 줍니다. 내부 오류 메시지와 SQL 오류를 응답에 담지 않습니다.
- 오류는 `fmt.Errorf("동작: %w", err)`로 감싸 위로 올립니다.
- 요청의 `context.Context`를 DB 호출까지 넘깁니다.
- 식별자는 영어, 주석은 한국어로 씁니다.

## 테스트

- 기준: [Go Test Comments](https://go.dev/wiki/TestComments). 단언 라이브러리를 쓰지 않습니다.
- 이름은 `Test<대상>_<상황>`.
- 핸들러 테스트는 생성된 핸들러에 `httptest`로 실제 HTTP 요청을 보내고, 실제 테스트 DB를 씁니다(docs ADR-0005).
- 데이터는 `internal/testdb` 도우미로 테스트마다 비우고 넣습니다.
- 테스트 DB를 함께 쓰므로 `t.Parallel`을 쓰지 않습니다. DB를 쓰는 패키지가 둘 이상이 되면 `scripts/check.sh`의 `go test`를 `-p 1`로 바꿉니다.
- 실패 메시지는 `ListPosts(page=3) = %v, want %v` 형식. 준비 단계가 실패할 때만 `t.Fatal`을 쓰고, 도우미에는 `t.Helper`를 붙입니다.
- 오류 응답은 상태 코드와 `Error` JSON이 있는지만 봅니다. 메시지 문자열은 비교하지 않습니다.
- 표 기반 테스트는 같은 로직의 경우들에만 씁니다.
