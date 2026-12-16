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

// pageSize는 목록 한 페이지의 게시글 수다(CB-D-002).
const pageSize = 20

// ListPosts는 GET /posts다. 삭제되지 않은 게시글을 최신순으로 한 페이지 준다.
func (s *Server) ListPosts(ctx context.Context, req api.ListPostsRequestObject) (api.ListPostsResponseObject, error) {
	// 생성 코드는 계약의 default, minimum을 적용하지 않는다.
	page := 1
	if req.Params.Page != nil {
		page = *req.Params.Page
	}
	if page < 1 {
		return api.ListPosts400JSONResponse{Message: "page는 1 이상이어야 합니다"}, nil
	}

	total, err := s.queries.CountPosts(ctx)
	if err != nil {
		return nil, fmt.Errorf("count posts: %w", err)
	}
	totalPages := (int(total) + pageSize - 1) / pageSize

	items := []api.PostSummary{}
	// 마지막 페이지를 넘으면 읽지 않는다. 그래서 OFFSET은 게시글 수를 넘지 않아 int32에 들어간다.
	if page <= totalPages {
		rows, err := s.queries.ListPosts(ctx, db.ListPostsParams{
			Offset: int32((page - 1) * pageSize),
			Limit:  pageSize,
		})
		if err != nil {
			return nil, fmt.Errorf("list posts: %w", err)
		}
		for _, r := range rows {
			items = append(items, api.PostSummary{
				Id:             r.ID,
				Title:          r.Title,
				AuthorNickname: r.AuthorNickname,
				CreatedAt:      r.CreatedAt.Time.UTC(),
				ViewCount:      int(r.ViewCount),
				CommentCount:   int(r.CommentCount),
			})
		}
	}
	return api.ListPosts200JSONResponse{Items: items, Page: page, TotalPages: totalPages}, nil
}

// GetPost는 GET /posts/{postId}다. 조회수를 1 올리고 올린 값을 준다.
func (s *Server) GetPost(ctx context.Context, req api.GetPostRequestObject) (api.GetPostResponseObject, error) {
	row, err := s.queries.ViewPost(ctx, req.PostId)
	if errors.Is(err, pgx.ErrNoRows) {
		return api.GetPost404JSONResponse{Message: "게시글을 찾을 수 없습니다"}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("view post %d: %w", req.PostId, err)
	}
	post := api.PostDetail{
		Id:             row.ID,
		Title:          row.Title,
		Body:           row.Body,
		AuthorNickname: row.AuthorNickname,
		CreatedAt:      row.CreatedAt.Time.UTC(),
		ViewCount:      int(row.ViewCount),
	}
	if row.UpdatedAt.Valid {
		updatedAt := row.UpdatedAt.Time.UTC()
		post.UpdatedAt = &updatedAt
	}
	return api.GetPost200JSONResponse(post), nil
}

// 게시글 제목과 내용의 최대 글자 수(코드 포인트, data-model.md Post.title, Post.body).
const (
	maxTitleChars = 50
	maxBodyChars  = 5000
)

// CreatePost는 POST /posts다. 로그인한 회원을 작성자로 게시글을 만든다. 로그인 확인이 입력값 검사보다 먼저다.
func (s *Server) CreatePost(ctx context.Context, req api.CreatePostRequestObject) (api.CreatePostResponseObject, error) {
	member, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession)
	if err != nil {
		return nil, err
	}
	if !ok {
		return api.CreatePost401JSONResponse{Message: "로그인하지 않았습니다"}, nil
	}

	title := strings.TrimSpace(req.Body.Title)
	body := req.Body.Body
	if fields := validatePost(title, body); len(fields) > 0 {
		return api.CreatePost400JSONResponse{Message: "입력값이 올바르지 않습니다", Fields: &fields}, nil
	}

	id, err := s.queries.CreatePost(ctx, db.CreatePostParams{AuthorID: member.ID, Title: title, Body: body})
	if err != nil {
		return nil, fmt.Errorf("create post: %w", err)
	}
	return api.CreatePost201JSONResponse{Id: id}, nil
}

// validatePost는 앞뒤 공백을 지운 제목과 받은 그대로의 내용을 검사해 틀린 칸을 모두 돌려준다.
// 공백만 있으면 비어 있는 것이다(CB-D-022).
func validatePost(title, body string) []api.FieldError {
	var fields []api.FieldError
	if n := utf8.RuneCountInString(title); n == 0 || n > maxTitleChars {
		fields = append(fields, api.FieldError{Field: api.Title, Reason: api.Invalid})
	}
	if strings.TrimSpace(body) == "" || utf8.RuneCountInString(body) > maxBodyChars {
		fields = append(fields, api.FieldError{Field: api.Body, Reason: api.Invalid})
	}
	return fields
}

// errNotImplemented는 아직 구현하지 않은 핸들러가 돌려준다(post-manage T008, T015에서 구현).
var errNotImplemented = errors.New("not implemented")

// GetPostForEdit는 GET /posts/{postId}/edit다.
func (s *Server) GetPostForEdit(ctx context.Context, req api.GetPostForEditRequestObject) (api.GetPostForEditResponseObject, error) {
	return nil, errNotImplemented
}

// UpdatePost는 PUT /posts/{postId}다.
func (s *Server) UpdatePost(ctx context.Context, req api.UpdatePostRequestObject) (api.UpdatePostResponseObject, error) {
	return nil, errNotImplemented
}

// DeletePost는 DELETE /posts/{postId}다.
func (s *Server) DeletePost(ctx context.Context, req api.DeletePostRequestObject) (api.DeletePostResponseObject, error) {
	return nil, errNotImplemented
}
