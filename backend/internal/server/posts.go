package server

import (
	"context"
	"errors"

	"community-board/backend/internal/api"
)

var errNotImplemented = errors.New("not implemented")

// ListPosts는 GET /posts다.
func (s *Server) ListPosts(ctx context.Context, req api.ListPostsRequestObject) (api.ListPostsResponseObject, error) {
	return nil, errNotImplemented
}

// GetPost는 GET /posts/{postId}다.
func (s *Server) GetPost(ctx context.Context, req api.GetPostRequestObject) (api.GetPostResponseObject, error) {
	return nil, errNotImplemented
}
