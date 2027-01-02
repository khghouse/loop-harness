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

// ListPosts는 GET /posts다. 삭제되지 않은 게시글을 sort의 순서(기본 최신순)로 한 페이지 준다.
func (s *Server) ListPosts(ctx context.Context, req api.ListPostsRequestObject) (api.ListPostsResponseObject, error) {
	// 생성 코드는 계약의 default, enum, minimum을 적용하지 않는다.
	// field는 q와 관계없이 먼저 검사한다(post-search data-model.md 검색 조건.field).
	field := api.SearchFieldAll
	if req.Params.Field != nil {
		field = *req.Params.Field
	}
	if !field.Valid() {
		return api.ListPosts400JSONResponse{Message: "field는 all, title, author 중 하나여야 합니다"}, nil
	}
	// 앞뒤 공백을 지운 검색어가 비어 있으면 전체 목록이다(검색 조건.q).
	q := ""
	if req.Params.Q != nil {
		q = strings.TrimSpace(*req.Params.Q)
	}

	// 없으면 latest다. 빈 값을 포함해 세 값이 아니면 400이다(post-sort data-model.md 정렬 조건.sort).
	sort := api.PostSortLatest
	if req.Params.Sort != nil {
		sort = *req.Params.Sort
	}
	if !sort.Valid() {
		return api.ListPosts400JSONResponse{Message: "sort는 latest, views, comments 중 하나여야 합니다"}, nil
	}

	page := 1
	if req.Params.Page != nil {
		page = *req.Params.Page
	}
	if page < 1 {
		return api.ListPosts400JSONResponse{Message: "page는 1 이상이어야 합니다"}, nil
	}

	// DB의 text는 널 문자와 UTF-8이 아닌 값을 담지 못하고, 쿼리에 넘기면 오류가 난다. 그런 검색어와 맞는 글은 없다.
	if strings.ContainsRune(q, 0) || !utf8.ValidString(q) {
		return api.ListPosts200JSONResponse{Items: []api.PostSummary{}, Page: page, TotalPages: 0}, nil
	}

	total, err := s.queries.CountPosts(ctx, db.CountPostsParams{Q: q, Field: string(field)})
	if err != nil {
		return nil, fmt.Errorf("count posts: %w", err)
	}
	totalPages := (int(total) + pageSize - 1) / pageSize

	items := []api.PostSummary{}
	// 마지막 페이지를 넘으면 읽지 않는다. 그래서 OFFSET은 게시글 수를 넘지 않아 int32에 들어간다.
	if page <= totalPages {
		rows, err := s.queries.ListPosts(ctx, db.ListPostsParams{
			Q:      q,
			Field:  string(field),
			Sort:   string(sort),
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
// 세션 쿠키는 없어도 되고, 있으면 그 회원 기준으로 canEdit, canDelete를 정한다.
func (s *Server) GetPost(ctx context.Context, req api.GetPostRequestObject) (api.GetPostResponseObject, error) {
	member, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession)
	if err != nil {
		return nil, err
	}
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
		CanEdit:        canEdit(member, ok, row.AuthorID),
		CanDelete:      canDelete(member, ok, row.AuthorID),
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
// 공백만 있으면 비어 있는 것이다(CB-D-022). 널 문자는 DB의 text에 담을 수 없어 받지 않는다.
func validatePost(title, body string) []api.FieldError {
	var fields []api.FieldError
	if n := utf8.RuneCountInString(title); n == 0 || n > maxTitleChars || strings.ContainsRune(title, 0) {
		fields = append(fields, api.FieldError{Field: api.Title, Reason: api.Invalid})
	}
	if strings.TrimSpace(body) == "" || utf8.RuneCountInString(body) > maxBodyChars || strings.ContainsRune(body, 0) {
		fields = append(fields, api.FieldError{Field: api.Body, Reason: api.Invalid})
	}
	return fields
}

// canEdit는 회원이 authorID의 게시글을 수정할 수 있는지 정한다. 역할과 관계없이 작성자 본인만이다(data-model.md "계산 값").
func canEdit(member db.GetSessionMemberRow, loggedIn bool, authorID int64) bool {
	return loggedIn && member.ID == authorID
}

// GetPostForEdit는 GET /posts/{postId}/edit다. 로그인 확인, 게시글 확인, 권한 확인 순으로 보고, 조회수를 올리지 않는다.
func (s *Server) GetPostForEdit(ctx context.Context, req api.GetPostForEditRequestObject) (api.GetPostForEditResponseObject, error) {
	member, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession)
	if err != nil {
		return nil, err
	}
	if !ok {
		return api.GetPostForEdit401JSONResponse{Message: "로그인하지 않았습니다"}, nil
	}
	post, err := s.queries.GetPostForAuthor(ctx, req.PostId)
	if errors.Is(err, pgx.ErrNoRows) {
		return api.GetPostForEdit404JSONResponse{Message: "게시글을 찾을 수 없습니다"}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get post %d for author: %w", req.PostId, err)
	}
	if !canEdit(member, true, post.AuthorID) {
		return api.GetPostForEdit403JSONResponse{Message: "게시글을 수정할 권한이 없습니다"}, nil
	}
	return api.GetPostForEdit200JSONResponse{Title: post.Title, Body: post.Body}, nil
}

// UpdatePost는 PUT /posts/{postId}다. 로그인 확인, 게시글 확인, 권한 확인, 입력값 검사 순으로 본다(plan.md 3절 "검사 순서와 응답").
func (s *Server) UpdatePost(ctx context.Context, req api.UpdatePostRequestObject) (api.UpdatePostResponseObject, error) {
	member, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession)
	if err != nil {
		return nil, err
	}
	if !ok {
		return api.UpdatePost401JSONResponse{Message: "로그인하지 않았습니다"}, nil
	}
	notFound := api.UpdatePost404JSONResponse{Message: "게시글을 찾을 수 없습니다"}
	post, err := s.queries.GetPostForAuthor(ctx, req.PostId)
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get post %d for author: %w", req.PostId, err)
	}
	if !canEdit(member, true, post.AuthorID) {
		return api.UpdatePost403JSONResponse{Message: "게시글을 수정할 권한이 없습니다"}, nil
	}

	title := strings.TrimSpace(req.Body.Title)
	body := req.Body.Body
	if fields := validatePost(title, body); len(fields) > 0 {
		return api.UpdatePost400JSONResponse{Message: "입력값이 올바르지 않습니다", Fields: &fields}, nil
	}

	updated, err := s.queries.UpdatePost(ctx, db.UpdatePostParams{ID: req.PostId, Title: title, Body: body})
	if err != nil {
		return nil, fmt.Errorf("update post %d: %w", req.PostId, err)
	}
	if updated == 0 { // 그사이 다른 요청이 지웠다.
		return notFound, nil
	}
	return api.UpdatePost204Response{}, nil
}

// DeletePost는 DELETE /posts/{postId}다. 로그인 확인, 게시글 확인, 권한 확인 순으로 보고, 게시글과 그 댓글을 함께 지운다.
func (s *Server) DeletePost(ctx context.Context, req api.DeletePostRequestObject) (api.DeletePostResponseObject, error) {
	member, ok, err := s.currentMember(ctx, req.Params.UnderscoreUnderscoreHostSession)
	if err != nil {
		return nil, err
	}
	if !ok {
		return api.DeletePost401JSONResponse{Message: "로그인하지 않았습니다"}, nil
	}
	notFound := api.DeletePost404JSONResponse{Message: "게시글을 찾을 수 없습니다"}
	post, err := s.queries.GetPostForAuthor(ctx, req.PostId)
	if errors.Is(err, pgx.ErrNoRows) {
		return notFound, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get post %d for author: %w", req.PostId, err)
	}
	if !canDelete(member, true, post.AuthorID) {
		return api.DeletePost403JSONResponse{Message: "게시글을 삭제할 권한이 없습니다"}, nil
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin delete post %d: %w", req.PostId, err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := s.queries.WithTx(tx)
	// 등록 중인 댓글까지 지우려면 먼저 잠그고 나서 지워야 한다(db/queries/posts.sql DeletePost).
	if err := q.LockPost(ctx, req.PostId); err != nil {
		return nil, fmt.Errorf("lock post %d: %w", req.PostId, err)
	}
	// 운영 로그는 관리자가 남의 글을 지울 때만 남긴다(data-model.md AdminLog "기록 조건"). 작성자가 아니면 권한상 관리자다.
	deleted, err := q.DeletePost(ctx, db.DeletePostParams{
		PostID:  req.PostId,
		AdminID: member.ID,
		Log:     member.ID != post.AuthorID,
	})
	if err != nil {
		return nil, fmt.Errorf("delete post %d: %w", req.PostId, err)
	}
	if deleted == 0 { // 그사이 다른 요청이 지웠다.
		return notFound, nil
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit delete post %d: %w", req.PostId, err)
	}
	return api.DeletePost204Response{}, nil
}
