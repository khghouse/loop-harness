package server

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"community-board/backend/internal/api"
	"community-board/backend/internal/db"
)

// errNotImplemented는 아직 구현하지 않은 핸들러의 오류다.
var errNotImplemented = errors.New("not implemented")

// maxCommentChars는 댓글의 최대 글자 수(코드 포인트, data-model.md Comment.body)다.
const maxCommentChars = 500

// roleAdmin은 관리자의 Member.role 값이다.
const roleAdmin = "admin"

// ListComments는 GET /posts/{postId}/comments다. 로그인하지 않아도 읽을 수 있고, 조회수를 올리지 않는다.
func (s *Server) ListComments(ctx context.Context, req api.ListCommentsRequestObject) (api.ListCommentsResponseObject, error) {
	member, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession)
	if err != nil {
		return nil, err
	}
	exists, err := s.queries.PostExists(ctx, req.PostId)
	if err != nil {
		return nil, fmt.Errorf("check post %d: %w", req.PostId, err)
	}
	if !exists {
		return api.ListComments404JSONResponse{Message: "게시글을 찾을 수 없습니다"}, nil
	}
	list, err := s.commentList(ctx, req.PostId, member, ok)
	if err != nil {
		return nil, err
	}
	return api.ListComments200JSONResponse(list), nil
}

// CreateComment는 POST /posts/{postId}/comments다. 로그인 확인, 입력값 검사, 게시글 확인 순으로 본다.
func (s *Server) CreateComment(ctx context.Context, req api.CreateCommentRequestObject) (api.CreateCommentResponseObject, error) {
	member, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession)
	if err != nil {
		return nil, err
	}
	if !ok {
		return api.CreateComment401JSONResponse{Message: "로그인하지 않았습니다"}, nil
	}
	body := req.Body.Body
	if !validComment(body) {
		fields := []api.FieldError{{Field: api.Body, Reason: api.Invalid}}
		return api.CreateComment400JSONResponse{Message: "입력값이 올바르지 않습니다", Fields: &fields}, nil
	}

	_, err = s.queries.CreateComment(ctx, db.CreateCommentParams{PostID: req.PostId, AuthorID: member.ID, Body: body})
	if errors.Is(err, pgx.ErrNoRows) {
		return api.CreateComment404JSONResponse{Message: "게시글을 찾을 수 없습니다"}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("create comment on post %d: %w", req.PostId, err)
	}
	list, err := s.commentList(ctx, req.PostId, member, true)
	if err != nil {
		return nil, err
	}
	return api.CreateComment201JSONResponse(list), nil
}

// DeleteComment는 DELETE /comments/{commentId}다.
func (s *Server) DeleteComment(ctx context.Context, req api.DeleteCommentRequestObject) (api.DeleteCommentResponseObject, error) {
	return nil, errNotImplemented
}

// validComment는 받은 그대로의 본문이 1~500자이고 공백만 있지 않은지 본다(CB-D-023).
func validComment(body string) bool {
	return strings.TrimSpace(body) != "" && utf8.RuneCountInString(body) <= maxCommentChars
}

// canDelete는 회원이 authorID의 댓글을 지울 수 있는지 정한다. 작성자 본인이거나 관리자다(data-model.md "계산 값").
func canDelete(member db.GetSessionMemberRow, loggedIn bool, authorID int64) bool {
	return loggedIn && (member.ID == authorID || member.Role == roleAdmin)
}

// commentList는 게시글의 댓글 전체를 읽어, 요청한 회원 기준의 canDelete를 붙여 돌려준다.
func (s *Server) commentList(ctx context.Context, postID int64, member db.GetSessionMemberRow, loggedIn bool) (api.CommentList, error) {
	rows, err := s.queries.ListComments(ctx, postID)
	if err != nil {
		return api.CommentList{}, fmt.Errorf("list comments of post %d: %w", postID, err)
	}
	items := []api.Comment{}
	for _, r := range rows {
		items = append(items, api.Comment{
			Id:             r.ID,
			AuthorNickname: r.AuthorNickname,
			Body:           r.Body,
			CreatedAt:      r.CreatedAt.Time.UTC(),
			CanDelete:      canDelete(member, loggedIn, r.AuthorID),
		})
	}
	return api.CommentList{Items: items}, nil
}
