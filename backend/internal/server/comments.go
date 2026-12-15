package server

import (
	"context"
	"errors"

	"community-board/backend/internal/api"
)

// errNotImplemented는 아직 구현하지 않은 핸들러의 오류다.
var errNotImplemented = errors.New("not implemented")

// ListComments는 GET /posts/{postId}/comments다.
func (s *Server) ListComments(ctx context.Context, req api.ListCommentsRequestObject) (api.ListCommentsResponseObject, error) {
	return nil, errNotImplemented
}

// CreateComment는 POST /posts/{postId}/comments다.
func (s *Server) CreateComment(ctx context.Context, req api.CreateCommentRequestObject) (api.CreateCommentResponseObject, error) {
	return nil, errNotImplemented
}

// DeleteComment는 DELETE /comments/{commentId}다.
func (s *Server) DeleteComment(ctx context.Context, req api.DeleteCommentRequestObject) (api.DeleteCommentResponseObject, error) {
	return nil, errNotImplemented
}
