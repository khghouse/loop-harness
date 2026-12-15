// Package api는 API 계약(docs/specs/community-board/contracts/)에서 생성한 서버 코드다.
// 생성된 *.gen.go는 고치지 않는다. 계약을 고치고 go generate ./...로 다시 만든다.
package api

// 계약 진입 파일에서 서버 인터페이스를 만든다.
//go:generate go tool -modfile=../../tools.mod oapi-codegen -config server.cfg.yaml ../../../docs/specs/community-board/contracts/openapi.yaml

// 모델은 리소스 파일마다 같은 패키지에 만든다. 진입 파일에서는 다른 파일의 스키마 타입이 생성되지 않는다.
// 리소스 파일을 더할 때 아래 형태로 한 줄을 더하고, server.cfg.yaml의 import-mapping에도 더한다.
// //go:generate go tool -modfile=../../tools.mod oapi-codegen -config models.cfg.yaml -o <resource>.gen.go ../../../docs/specs/community-board/contracts/<resource>.yaml
//go:generate go tool -modfile=../../tools.mod oapi-codegen -config models.cfg.yaml -o posts.gen.go ../../../docs/specs/community-board/contracts/posts.yaml
//go:generate go tool -modfile=../../tools.mod oapi-codegen -config models.cfg.yaml -o members.gen.go ../../../docs/specs/community-board/contracts/members.yaml
//go:generate go tool -modfile=../../tools.mod oapi-codegen -config models.cfg.yaml -o sessions.gen.go ../../../docs/specs/community-board/contracts/sessions.yaml
//go:generate go tool -modfile=../../tools.mod oapi-codegen -config models.cfg.yaml -o comments.gen.go ../../../docs/specs/community-board/contracts/comments.yaml

// common.yaml은 경로가 없어 skip-prune을 둔 설정으로 만든다.
//go:generate go tool -modfile=../../tools.mod oapi-codegen -config common.cfg.yaml -o common.gen.go ../../../docs/specs/community-board/contracts/common.yaml
