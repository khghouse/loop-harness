package server

import (
	"context"
	"errors"
	"fmt"
	"net/http"

	"github.com/jackc/pgx/v5/pgconn"

	"community-board/backend/internal/api"
	"community-board/backend/internal/auth"
	"community-board/backend/internal/db"
)

// sessionMaxAge는 세션 쿠키의 Max-Age(초)다. DB의 만료 시각과 같은 24시간이다(docs ADR-0009).
const sessionMaxAge = 24 * 60 * 60

// SignUp은 POST /members다. 입력값을 검사하고, 중복을 확인한 뒤 회원과 세션을 한 트랜잭션으로 만든다.
func (s *Server) SignUp(ctx context.Context, req api.SignUpRequestObject) (api.SignUpResponseObject, error) {
	if _, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession); err != nil {
		return nil, err
	} else if ok {
		return api.SignUp403JSONResponse{Message: "이미 로그인했습니다"}, nil
	}

	in, fieldErrs := auth.ValidateSignUp(auth.SignUpInput{
		Email:           req.Body.Email,
		Nickname:        req.Body.Nickname,
		Password:        req.Body.Password,
		PasswordConfirm: req.Body.PasswordConfirm,
	})
	if len(fieldErrs) > 0 {
		return api.SignUp400JSONResponse{Message: "입력값이 올바르지 않습니다", Fields: &fieldErrs}, nil
	}

	dup, err := s.queries.CheckMemberDuplicates(ctx, db.CheckMemberDuplicatesParams{Email: in.Email, Nickname: in.Nickname})
	if err != nil {
		return nil, fmt.Errorf("check member duplicates: %w", err)
	}
	if dup.EmailTaken || dup.NicknameTaken {
		return signUpConflict(dup.EmailTaken, dup.NicknameTaken), nil
	}

	hash, err := auth.HashPassword(in.Password)
	if err != nil {
		return nil, fmt.Errorf("hash password: %w", err)
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin sign up: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := s.queries.WithTx(tx)

	member, err := q.CreateMember(ctx, db.CreateMemberParams{Email: in.Email, Nickname: in.Nickname, PasswordHash: hash})
	// 확인과 넣기 사이에 같은 값으로 가입한 요청이 있으면 고유 제약이 막는다.
	if pgErr, ok := errors.AsType[*pgconn.PgError](err); ok && pgErr.Code == "23505" {
		return signUpConflict(pgErr.ConstraintName == "members_email_key", pgErr.ConstraintName == "members_nickname_key"), nil
	}
	if err != nil {
		return nil, fmt.Errorf("create member: %w", err)
	}
	cookie, err := createSession(ctx, q, member.ID)
	if err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit sign up: %w", err)
	}
	return api.SignUp201JSONResponse{
		Body:    api.Me{Id: member.ID, Nickname: member.Nickname},
		Headers: api.SignUp201ResponseHeaders{SetCookie: &cookie},
	}, nil
}

func signUpConflict(emailTaken, nicknameTaken bool) api.SignUp409JSONResponse {
	var fields []api.FieldError
	if emailTaken {
		fields = append(fields, api.FieldError{Field: api.Email, Reason: api.Duplicate})
	}
	if nicknameTaken {
		fields = append(fields, api.FieldError{Field: api.Nickname, Reason: api.Duplicate})
	}
	return api.SignUp409JSONResponse{Message: "이미 쓰이는 값입니다", Fields: &fields}
}

// createSession은 새 세션을 넣고 Set-Cookie 헤더 값을 돌려준다(plan.md 3절 "세션").
func createSession(ctx context.Context, q *db.Queries, memberID int64) (string, error) {
	id, err := auth.NewSessionID()
	if err != nil {
		return "", err
	}
	if err := q.CreateSession(ctx, db.CreateSessionParams{TokenHash: auth.HashSessionID(id), MemberID: memberID}); err != nil {
		return "", fmt.Errorf("create session: %w", err)
	}
	cookie := &http.Cookie{
		Name:     sessionCookieName,
		Value:    id,
		Path:     "/",
		MaxAge:   sessionMaxAge,
		Secure:   true,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	}
	return cookie.String(), nil
}

// GetMe는 GET /members/me다. 유효한 세션의 회원을 준다.
func (s *Server) GetMe(ctx context.Context, req api.GetMeRequestObject) (api.GetMeResponseObject, error) {
	member, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession)
	if err != nil {
		return nil, err
	}
	if !ok {
		return api.GetMe401JSONResponse{Message: "로그인하지 않았습니다"}, nil
	}
	return api.GetMe200JSONResponse{Id: member.ID, Nickname: member.Nickname}, nil
}
