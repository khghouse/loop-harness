package server

import (
	"context"
	"errors"
	"fmt"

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

// CreatePost는 POST /posts다.
func (s *Server) CreatePost(ctx context.Context, req api.CreatePostRequestObject) (api.CreatePostResponseObject, error) {
	return nil, errors.New("not implemented")
}
