package server

import (
	"context"
	"errors"

	"community-board/backend/internal/api"
)

// LogIn은 POST /sessions다.
func (s *Server) LogIn(ctx context.Context, req api.LogInRequestObject) (api.LogInResponseObject, error) {
	return nil, errors.New("not implemented")
}
