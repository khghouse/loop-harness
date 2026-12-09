package server

import (
	"context"
	"errors"

	"community-board/backend/internal/api"
)

// SignUp은 POST /members다.
func (s *Server) SignUp(ctx context.Context, req api.SignUpRequestObject) (api.SignUpResponseObject, error) {
	return nil, errors.New("not implemented")
}

// GetMe는 GET /members/me다.
func (s *Server) GetMe(ctx context.Context, req api.GetMeRequestObject) (api.GetMeResponseObject, error) {
	return nil, errors.New("not implemented")
}
