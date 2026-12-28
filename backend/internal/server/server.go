// Package server는 계약에서 생성한 서버 인터페이스(api.StrictServerInterface)의 구현이다.
package server

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strconv"

	"github.com/jackc/pgx/v5"

	"github.com/jackc/pgx/v5/pgxpool"

	"community-board/backend/internal/api"
	"community-board/backend/internal/auth"
	"community-board/backend/internal/db"
)

// Server는 api.StrictServerInterface를 구현한다.
type Server struct {
	pool      *pgxpool.Pool
	queries   *db.Queries
	appOrigin string
}

var _ api.StrictServerInterface = (*Server)(nil)

// New는 pool을 쓰는 Server를 만든다. appOrigin은 앱 출처(APP_ORIGIN)로, 상태를 바꾸는 요청의 Origin과 비교한다.
func New(pool *pgxpool.Pool, appOrigin string) *Server {
	return &Server{pool: pool, queries: db.New(pool), appOrigin: appOrigin}
}

// Handler는 계약의 경로를 mux에 등록하고 mux를 돌려준다.
// 요청 파라미터 바인딩에 실패하면 400과 계약의 Error JSON을 준다.
// GET, HEAD, OPTIONS가 아닌 요청은 Origin이 앱 출처와 같을 때만 받는다(plan.md 3절 "CSRF").
func Handler(s *Server, mux *http.ServeMux) http.Handler {
	strict := api.NewStrictHandlerWithOptions(s, nil, api.StrictHTTPServerOptions{
		RequestErrorHandlerFunc:  writeError(http.StatusBadRequest, "잘못된 요청입니다"),
		ResponseErrorHandlerFunc: writeError(http.StatusInternalServerError, "서버 오류가 발생했습니다"),
	})
	h := api.HandlerWithOptions(strict, api.StdHTTPServerOptions{
		BaseRouter:       mux,
		ErrorHandlerFunc: writeError(http.StatusBadRequest, "잘못된 요청입니다"),
	})
	return requireSameOrigin(s.appOrigin, h)
}

// requireSameOrigin은 상태를 바꿀 수 있는 메서드의 요청에서 Origin 헤더가 appOrigin과 다르거나 없으면 403을 준다.
func requireSameOrigin(appOrigin string, next http.Handler) http.Handler {
	forbidden := writeError(http.StatusForbidden, "허용되지 않은 출처입니다")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
		default:
			if origin := r.Header.Get("Origin"); origin != appOrigin {
				forbidden(w, r, fmt.Errorf("origin %q", origin))
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// sessionCookieName은 세션 쿠키의 이름이다(docs ADR-0003).
const sessionCookieName = "__Host-session"

// currentMember는 세션 쿠키 값이 유효한 세션이면 그 회원을 돌려준다. 아니면 ok가 거짓이다.
func (s *Server) currentMember(ctx context.Context, sessionID *string) (member db.GetSessionMemberRow, ok bool, err error) {
	if sessionID == nil || *sessionID == "" {
		return db.GetSessionMemberRow{}, false, nil
	}
	member, err = s.queries.GetSessionMember(ctx, auth.HashSessionID(*sessionID))
	if errors.Is(err, pgx.ErrNoRows) {
		return db.GetSessionMemberRow{}, false, nil
	}
	if err != nil {
		return db.GetSessionMemberRow{}, false, fmt.Errorf("get session member: %w", err)
	}
	return member, true, nil
}

// writeError는 오류를 로그에 남기고, 응답에는 내부 오류 대신 정해진 메시지만 담는다.
func writeError(status int, message string) func(http.ResponseWriter, *http.Request, error) {
	return func(w http.ResponseWriter, r *http.Request, err error) {
		log.Printf("%s: %d: %v", strconv.Quote(r.Method+" "+r.URL.Path), status, err)
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(api.Error{Message: message})
	}
}
