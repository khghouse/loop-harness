package server_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"community-board/backend/internal/api"
	"community-board/backend/internal/testdb"
)

const (
	memberEmail    = "minji@example.com"
	memberPassword = "hiking2026"
)

// newLoginServer는 memberEmail, memberPassword로 로그인할 수 있는 회원 하나를 넣은 테스트 서버를 돌려준다.
func newLoginServer(t *testing.T) (*httptest.Server, *pgxpool.Pool) {
	t.Helper()
	ts, pool := newTestServer(t)
	testdb.InsertMemberWithPassword(t, pool, memberEmail, "푸른고래", memberPassword)
	return ts, pool
}

func logIn(t *testing.T, ts *httptest.Server, email, password string, out any) *http.Response {
	t.Helper()
	return send(t, ts, http.MethodPost, "/sessions", api.LogInRequest{Email: email, Password: password}, testOrigin, "", out)
}

// failLogIn은 틀린 비밀번호로 로그인하고 상태 코드와 오류 본문을 돌려준다.
func failLogIn(t *testing.T, ts *httptest.Server, email string) (int, api.Error) {
	t.Helper()
	var e api.Error
	res := logIn(t, ts, email, "wrongpass1", &e)
	return res.StatusCode, e
}

func remaining(e api.Error) int {
	if e.RemainingAttempts == nil {
		return -1
	}
	return *e.RemainingAttempts
}

func failedCount(t *testing.T, pool *pgxpool.Pool, email string) int {
	t.Helper()
	var n int
	if err := pool.QueryRow(context.Background(),
		"SELECT COALESCE((SELECT failed_count FROM login_attempts WHERE email = $1), 0)", email).Scan(&n); err != nil {
		t.Fatalf("read failed_count of %s: %v", email, err)
	}
	return n
}

// expireLock은 이메일의 잠금 시간을 지나게 한다.
func expireLock(t *testing.T, pool *pgxpool.Pool, email string) {
	t.Helper()
	if _, err := pool.Exec(context.Background(),
		"UPDATE login_attempts SET locked_until = now() - interval '1 second' WHERE email = $1", email); err != nil {
		t.Fatalf("expire lock of %s: %v", email, err)
	}
}

// lockOut은 틀린 비밀번호 5번으로 이메일을 잠그고 잠금 해제 시각을 돌려준다.
func lockOut(t *testing.T, ts *httptest.Server, email string) time.Time {
	t.Helper()
	for range 4 {
		if status, _ := failLogIn(t, ts, email); status != http.StatusUnauthorized {
			t.Fatalf("POST /sessions (wrong password) status = %d, want %d", status, http.StatusUnauthorized)
		}
	}
	status, e := failLogIn(t, ts, email)
	if status != http.StatusTooManyRequests || e.LockedUntil == nil {
		t.Fatalf("POST /sessions (5th wrong password) = %d, lockedUntil %v, want %d with lockedUntil", status, e.LockedUntil, http.StatusTooManyRequests)
	}
	return *e.LockedUntil
}

func TestLogIn_Success(t *testing.T) {
	ts, pool := newLoginServer(t)
	failLogIn(t, ts, memberEmail)

	var me api.Me
	res := logIn(t, ts, "  MINJI@Example.com ", memberPassword, &me)
	if res.StatusCode != http.StatusCreated {
		t.Fatalf("POST /sessions status = %d, want %d", res.StatusCode, http.StatusCreated)
	}
	if me.Nickname != "푸른고래" {
		t.Errorf("POST /sessions nickname = %q, want %q", me.Nickname, "푸른고래")
	}
	sessionID := checkSessionCookie(t, res)

	var got api.Me
	if res := send(t, ts, http.MethodGet, "/members/me", nil, "", sessionID, &got); res.StatusCode != http.StatusOK {
		t.Fatalf("GET /members/me status = %d, want %d", res.StatusCode, http.StatusOK)
	}
	if got != me {
		t.Errorf("GET /members/me = %+v, want %+v", got, me)
	}
	if n := failedCount(t, pool, memberEmail); n != 0 {
		t.Errorf("failed_count after success = %d, want 0", n)
	}
}

func TestLogIn_WrongPassword(t *testing.T) {
	ts, _ := newLoginServer(t)

	for _, email := range []string{memberEmail, "nobody@example.com"} {
		var e api.Error
		res := logIn(t, ts, email, "wrongpass1", &e)
		if res.StatusCode != http.StatusUnauthorized {
			t.Errorf("POST /sessions (%s, wrong) status = %d, want %d", email, res.StatusCode, http.StatusUnauthorized)
		}
		if got := remaining(e); got != 4 {
			t.Errorf("POST /sessions (%s, wrong) remainingAttempts = %d, want 4", email, got)
		}
		if c := res.Header.Values("Set-Cookie"); len(c) != 0 {
			t.Errorf("POST /sessions (%s, wrong) Set-Cookie = %q, want none", email, c)
		}
	}
}

func TestLogIn_LocksAfterFiveFailures(t *testing.T) {
	ts, pool := newLoginServer(t)

	for _, want := range []int{4, 3, 2, 1} {
		status, e := failLogIn(t, ts, memberEmail)
		if status != http.StatusUnauthorized || remaining(e) != want {
			t.Errorf("POST /sessions (wrong) = %d, remainingAttempts %d, want %d, %d", status, remaining(e), http.StatusUnauthorized, want)
		}
	}
	before := time.Now()
	status, e := failLogIn(t, ts, memberEmail)
	if status != http.StatusTooManyRequests {
		t.Fatalf("POST /sessions (5th wrong) status = %d, want %d", status, http.StatusTooManyRequests)
	}
	if e.LockedUntil == nil {
		t.Fatalf("POST /sessions (5th wrong) lockedUntil = nil, want about now + 10m")
	}
	lockedUntil := *e.LockedUntil
	if d := lockedUntil.Sub(before.Add(10 * time.Minute)); d < -5*time.Second || d > 5*time.Second {
		t.Errorf("POST /sessions (5th wrong) lockedUntil = %v, want about %v", lockedUntil, before.Add(10*time.Minute))
	}

	// 잠긴 동안에는 비밀번호가 맞아도 429이고 해제 시각이 그대로다.
	var locked api.Error
	res := logIn(t, ts, memberEmail, memberPassword, &locked)
	if res.StatusCode != http.StatusTooManyRequests {
		t.Errorf("POST /sessions (locked, correct) status = %d, want %d", res.StatusCode, http.StatusTooManyRequests)
	}
	if locked.LockedUntil == nil || !locked.LockedUntil.Equal(lockedUntil) {
		t.Errorf("POST /sessions (locked, correct) lockedUntil = %v, want %v", locked.LockedUntil, lockedUntil)
	}
	if c := res.Header.Values("Set-Cookie"); len(c) != 0 {
		t.Errorf("POST /sessions (locked, correct) Set-Cookie = %q, want none", c)
	}

	expireLock(t, pool, memberEmail)
	if res := logIn(t, ts, memberEmail, memberPassword, nil); res.StatusCode != http.StatusCreated {
		t.Errorf("POST /sessions (lock expired, correct) status = %d, want %d", res.StatusCode, http.StatusCreated)
	}
}

func TestLogIn_SuccessResetsCount(t *testing.T) {
	ts, _ := newLoginServer(t)
	for range 3 {
		failLogIn(t, ts, memberEmail)
	}
	if res := logIn(t, ts, memberEmail, memberPassword, nil); res.StatusCode != http.StatusCreated {
		t.Fatalf("POST /sessions (correct) status = %d, want %d", res.StatusCode, http.StatusCreated)
	}
	if status, e := failLogIn(t, ts, memberEmail); status != http.StatusUnauthorized || remaining(e) != 4 {
		t.Errorf("POST /sessions (wrong after success) = %d, remainingAttempts %d, want %d, 4", status, remaining(e), http.StatusUnauthorized)
	}
}

func TestLogIn_FailureAfterLockExpires(t *testing.T) {
	ts, pool := newLoginServer(t)
	lockOut(t, ts, memberEmail)
	expireLock(t, pool, memberEmail)

	if status, e := failLogIn(t, ts, memberEmail); status != http.StatusUnauthorized || remaining(e) != 4 {
		t.Errorf("POST /sessions (wrong after lock expired) = %d, remainingAttempts %d, want %d, 4", status, remaining(e), http.StatusUnauthorized)
	}
}

func TestLogIn_InvalidInput(t *testing.T) {
	ts, pool := newLoginServer(t)

	tests := []struct {
		name     string
		email    string
		password string
	}{
		{"empty email", "", memberPassword},
		{"blank email", "   ", memberPassword},
		{"empty password", memberEmail, ""},
		{"NUL in email", "min\x00ji@example.com", memberPassword},
	}
	for _, tt := range tests {
		var e api.Error
		res := logIn(t, ts, tt.email, tt.password, &e)
		if res.StatusCode != http.StatusBadRequest {
			t.Errorf("POST /sessions (%s) status = %d, want %d", tt.name, res.StatusCode, http.StatusBadRequest)
		}
	}
	if n := failedCount(t, pool, memberEmail); n != 0 {
		t.Errorf("failed_count after invalid input = %d, want 0", n)
	}
	var rows int
	if err := pool.QueryRow(context.Background(), "SELECT count(*) FROM login_attempts").Scan(&rows); err != nil {
		t.Fatalf("count login_attempts: %v", err)
	}
	if rows != 0 {
		t.Errorf("login_attempts rows after invalid input = %d, want 0", rows)
	}
}

func TestLogIn_Origin(t *testing.T) {
	ts, _ := newLoginServer(t)
	for _, origin := range []string{"", "http://evil.example.com"} {
		var e api.Error
		res := send(t, ts, http.MethodPost, "/sessions", api.LogInRequest{Email: memberEmail, Password: memberPassword}, origin, "", &e)
		if res.StatusCode != http.StatusForbidden {
			t.Errorf("POST /sessions (Origin %q) status = %d, want %d", origin, res.StatusCode, http.StatusForbidden)
		}
	}
}

func TestLogIn_LoggedIn(t *testing.T) {
	ts, pool := newTestServer(t)
	id := testdb.InsertMemberWithPassword(t, pool, memberEmail, "푸른고래", memberPassword)
	sessionID := testdb.InsertSession(t, pool, id, time.Now().Add(time.Hour))

	var e api.Error
	res := send(t, ts, http.MethodPost, "/sessions", api.LogInRequest{Email: memberEmail, Password: memberPassword}, testOrigin, sessionID, &e)
	if res.StatusCode != http.StatusForbidden {
		t.Errorf("POST /sessions (logged in) status = %d, want %d", res.StatusCode, http.StatusForbidden)
	}
}

func TestLogIn_ConcurrentFailures(t *testing.T) {
	ts, _ := newLoginServer(t)

	const n = 5
	statuses := make([]int, n)
	var wg sync.WaitGroup
	for i := range n {
		wg.Go(func() {
			b, _ := json.Marshal(api.LogInRequest{Email: memberEmail, Password: "wrongpass1"})
			req, _ := http.NewRequest(http.MethodPost, ts.URL+"/sessions", bytes.NewReader(b))
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("Origin", testOrigin)
			res, err := http.DefaultClient.Do(req)
			if err != nil {
				t.Errorf("POST /sessions: %v", err)
				return
			}
			_ = res.Body.Close()
			statuses[i] = res.StatusCode
		})
	}
	wg.Wait()

	slices.Sort(statuses)
	want := []int{http.StatusUnauthorized, http.StatusUnauthorized, http.StatusUnauthorized, http.StatusUnauthorized, http.StatusTooManyRequests}
	if !slices.Equal(statuses, want) {
		t.Errorf("concurrent wrong POST /sessions statuses = %v, want %v", statuses, want)
	}
	if res := logIn(t, ts, memberEmail, memberPassword, nil); res.StatusCode != http.StatusTooManyRequests {
		t.Errorf("POST /sessions (after concurrent failures, correct) status = %d, want %d", res.StatusCode, http.StatusTooManyRequests)
	}
}
