package server

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"

	"community-board/backend/internal/api"
	"community-board/backend/internal/auth"
)

// maxLoginFailures는 잠기기 전까지의 연속 실패 횟수다(CB-FR-036).
const maxLoginFailures = 5

// LogIn은 POST /sessions다. 실패 횟수와 잠금은 이메일 단위로 센다(data-model.md LoginAttempt).
func (s *Server) LogIn(ctx context.Context, req api.LogInRequestObject) (api.LogInResponseObject, error) {
	if _, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession); err != nil {
		return nil, err
	} else if ok {
		return api.LogIn403JSONResponse{Message: "이미 로그인했습니다"}, nil
	}

	email := auth.NormalizeEmail(req.Body.Email)
	password := req.Body.Password
	// 비어 있거나 이메일에 DB의 text가 담지 못하는 널 문자가 있는 요청은 시도로 세지 않는다.
	if email == "" || password == "" || strings.ContainsRune(email, 0) {
		return api.LogIn400JSONResponse{Message: "이메일과 비밀번호를 올바르게 입력해야 합니다"}, nil
	}

	lockedUntil, err := s.queries.GetLoginLock(ctx, email)
	if err == nil {
		t := lockedUntil.Time.UTC()
		return api.LogIn429JSONResponse{Message: "로그인이 잠겼습니다", LockedUntil: &t}, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return nil, fmt.Errorf("get login lock: %w", err)
	}

	member, err := s.queries.GetMemberByEmail(ctx, email)
	found := err == nil
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, fmt.Errorf("get member by email: %w", err)
	}

	if found && auth.VerifyPassword(member.PasswordHash, password) {
		tx, err := s.pool.Begin(ctx)
		if err != nil {
			return nil, fmt.Errorf("begin log in: %w", err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		q := s.queries.WithTx(tx)
		if err := q.ResetLoginFailures(ctx, email); err != nil {
			return nil, fmt.Errorf("reset login failures: %w", err)
		}
		cookie, err := createSession(ctx, q, member.ID)
		if err != nil {
			return nil, err
		}
		if err := tx.Commit(ctx); err != nil {
			return nil, fmt.Errorf("commit log in: %w", err)
		}
		return api.LogIn201JSONResponse{
			Body:    api.Me{Id: member.ID, Nickname: member.Nickname},
			Headers: api.LogIn201ResponseHeaders{SetCookie: &cookie},
		}, nil
	}

	// 가입되지 않은 이메일도 같은 방식으로 세고 같은 응답을 준다.
	failure, err := s.queries.RecordLoginFailure(ctx, email)
	if err != nil {
		return nil, fmt.Errorf("record login failure: %w", err)
	}
	if failure.Locked {
		t := failure.LockedUntil.Time.UTC()
		return api.LogIn429JSONResponse{Message: "로그인이 잠겼습니다", LockedUntil: &t}, nil
	}
	remaining := maxLoginFailures - int(failure.FailedCount)
	return api.LogIn401JSONResponse{Message: "이메일 또는 비밀번호가 올바르지 않습니다", RemainingAttempts: &remaining}, nil
}
