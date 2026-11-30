// Package db는 sqlc가 db/queries와 db/migrations에서 생성한 DB 접근 코드다.
// 생성된 파일은 고치지 않는다. SQL을 고치고 go generate ./...로 다시 만든다.
package db

// sqlc는 쿼리 파일이 없으면 실패하므로, 쿼리가 생기기 전에는 건너뛴다.
//go:generate sh -c "if ls ../../db/queries/*.sql >/dev/null 2>&1; then go tool -modfile=../../tools.mod sqlc generate -f ../../sqlc.yaml; fi"
