// Package server는 계약에서 생성한 서버 인터페이스(api.StrictServerInterface)의 구현이다.
package server

import (
	"encoding/json"
	"log"
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"

	"community-board/backend/internal/api"
	"community-board/backend/internal/db"
)

// Server는 api.StrictServerInterface를 구현한다.
type Server struct {
	queries *db.Queries
}

var _ api.StrictServerInterface = (*Server)(nil)

// New는 pool을 쓰는 Server를 만든다.
func New(pool *pgxpool.Pool) *Server {
	return &Server{queries: db.New(pool)}
}

// Handler는 계약의 경로를 mux에 등록하고 mux를 돌려준다.
// 요청 파라미터 바인딩에 실패하면 400과 계약의 Error JSON을 준다.
func Handler(s *Server, mux *http.ServeMux) http.Handler {
	strict := api.NewStrictHandlerWithOptions(s, nil, api.StrictHTTPServerOptions{
		RequestErrorHandlerFunc:  writeError(http.StatusBadRequest, "잘못된 요청입니다"),
		ResponseErrorHandlerFunc: writeError(http.StatusInternalServerError, "서버 오류가 발생했습니다"),
	})
	return api.HandlerWithOptions(strict, api.StdHTTPServerOptions{
		BaseRouter:       mux,
		ErrorHandlerFunc: writeError(http.StatusBadRequest, "잘못된 요청입니다"),
	})
}

// writeError는 오류를 로그에 남기고, 응답에는 내부 오류 대신 정해진 메시지만 담는다.
func writeError(status int, message string) func(http.ResponseWriter, *http.Request, error) {
	return func(w http.ResponseWriter, r *http.Request, err error) {
		log.Printf("%s %s: %d: %v", r.Method, r.URL.Path, status, err)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(api.Error{Message: message})
	}
}
