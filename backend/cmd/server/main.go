// Command server는 커뮤니티 게시판 API 서버다.
package main

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"community-board/backend/internal/server"
)

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		return errors.New("DATABASE_URL is not set")
	}
	port := cmp.Or(os.Getenv("PORT"), "8080")
	appOrigin := cmp.Or(os.Getenv("APP_ORIGIN"), "http://localhost:3000")

	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		return fmt.Errorf("open database: %w", err)
	}
	defer pool.Close()
	if err := pool.Ping(ctx); err != nil {
		return fmt.Errorf("connect database: %w", err)
	}

	// 경로는 계약(docs/specs/community-board/contracts/)에서 생성한 코드로 등록한다.
	handler := server.Handler(server.New(pool, appOrigin), http.NewServeMux())

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Printf("listening on %s", strconv.Quote(srv.Addr))
	return srv.ListenAndServe()
}
