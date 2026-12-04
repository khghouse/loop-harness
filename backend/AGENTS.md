# backend

- 루트 `AGENTS.md`의 규칙을 함께 따른다.
- 기준: [Google Go Style Guide](https://google.github.io/styleguide/go/guide)(가이드가 기준, 결정과 모범 사례는 참고)와 [Go Code Review Comments](https://go.dev/wiki/CodeReviewComments). 포맷과 기계 검사는 gofmt와 golangci-lint가 판정한다.
- 아래는 기준 가이드가 정하지 않았거나, 이 프로젝트가 따로 정한 것이다. 작성 규칙은 `harness/conventions/README.md`.

## 패키지 역할

- `cmd/server`: 설정을 읽고 조립해 서버를 띄운다. 로직을 두지 않는다.
- `internal/api`: oapi-codegen 생성 코드. 고치지 않는다. 원본은 `docs/specs/<project>/contracts/`.
- `internal/db`: sqlc 생성 코드. 고치지 않는다. 원본은 `db/queries/*.sql`, `db/migrations/*.sql`.
- `internal/server`: 생성된 서버 인터페이스의 구현. 리소스마다 파일 하나(`posts.go`, `posts_test.go`).
- `internal/testdb`: 테스트에서만 쓰는 DB 도우미.
- 위 역할에 맞지 않을 때만 새 패키지를 만든다.

## 규칙

- 오류 응답은 계약의 `Error` JSON으로 준다. 내부 오류 메시지와 SQL 오류를 응답에 담지 않는다.
- 오류는 `fmt.Errorf("동작: %w", err)`로 감싸 위로 올린다.
- 요청의 `context.Context`를 DB 호출까지 넘긴다.
- 테스트 이름은 `Test<대상>_<상황>`. 실제 테스트 DB를 쓰고(docs ADR-0005), 단언 라이브러리를 쓰지 않는다.
- 식별자는 영어, 주석은 한국어로 쓴다.
