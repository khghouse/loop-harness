package server_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"community-board/backend/internal/api"
	"community-board/backend/internal/testdb"
)

const sessionCookie = "__Host-session"

// send는 JSON 본문으로 요청을 보낸다. origin이 비어 있지 않으면 Origin 헤더를, sessionID가 비어 있지 않으면 세션 쿠키를 단다.
// out이 nil이 아니면 본문을 JSON으로 읽는다. 돌려준 응답의 본문은 이미 닫혀 있다.
func send(t *testing.T, ts *httptest.Server, method, path string, body any, origin, sessionID string, out any) *http.Response {
	t.Helper()
	var r *bytes.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			t.Fatalf("marshal body: %v", err)
		}
		r = bytes.NewReader(b)
	} else {
		r = bytes.NewReader(nil)
	}
	req, err := http.NewRequest(method, ts.URL+path, r)
	if err != nil {
		t.Fatalf("new request: %v", err)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	if sessionID != "" {
		req.AddCookie(&http.Cookie{Name: sessionCookie, Value: sessionID})
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("%s %s: %v", method, path, err)
	}
	defer func() { _ = res.Body.Close() }()
	if out != nil {
		if err := json.NewDecoder(res.Body).Decode(out); err != nil {
			t.Fatalf("%s %s: decode body: %v", method, path, err)
		}
	}
	return res
}

// checkSessionCookie는 응답의 Set-Cookie가 세션 쿠키 하나이고 정해진 속성을 모두 가졌는지 보고, 세션 ID를 돌려준다(plan.md 3절 "세션").
func checkSessionCookie(t *testing.T, res *http.Response) string {
	t.Helper()
	values := res.Header.Values("Set-Cookie")
	if len(values) != 1 {
		t.Fatalf("Set-Cookie = %q, want one cookie", values)
	}
	parts := strings.Split(values[0], "; ")
	id, ok := strings.CutPrefix(parts[0], sessionCookie+"=")
	if !ok || id == "" {
		t.Fatalf("Set-Cookie = %q, want %s=<id> first", values[0], sessionCookie)
	}
	for _, attr := range []string{"Path=/", "Max-Age=86400", "Secure", "HttpOnly", "SameSite=Lax"} {
		if !slices.Contains(parts[1:], attr) {
			t.Errorf("Set-Cookie = %q, want attribute %q", values[0], attr)
		}
	}
	return id
}

func signUpBody(email, nickname, password, confirm string) api.SignUpRequest {
	return api.SignUpRequest{Email: email, Nickname: nickname, Password: password, PasswordConfirm: confirm}
}

func countMembers(t *testing.T, pool *pgxpool.Pool) int {
	t.Helper()
	var n int
	if err := pool.QueryRow(context.Background(), "SELECT count(*) FROM members").Scan(&n); err != nil {
		t.Fatalf("count members: %v", err)
	}
	return n
}

func fieldsOf(e api.Error) []api.FieldError {
	if e.Fields == nil {
		return nil
	}
	return *e.Fields
}

func TestSignUp_CreatesMemberAndSession(t *testing.T) {
	ts, pool := newTestServer(t)

	var me api.Me
	res := send(t, ts, http.MethodPost, "/members",
		signUpBody(" Minji@Example.COM ", " 푸른고래 ", "hiking2026", "hiking2026"), testOrigin, "", &me)
	if res.StatusCode != http.StatusCreated {
		t.Fatalf("POST /members status = %d, want %d", res.StatusCode, http.StatusCreated)
	}
	if me.Nickname != "푸른고래" {
		t.Errorf("POST /members nickname = %q, want %q", me.Nickname, "푸른고래")
	}
	sessionID := checkSessionCookie(t, res)

	var email, role, hash string
	if err := pool.QueryRow(context.Background(),
		"SELECT email, role, password_hash FROM members WHERE id = $1", me.Id).Scan(&email, &role, &hash); err != nil {
		t.Fatalf("read member %d: %v", me.Id, err)
	}
	if email != "minji@example.com" {
		t.Errorf("stored email = %q, want %q", email, "minji@example.com")
	}
	if role != "member" {
		t.Errorf("stored role = %q, want %q", role, "member")
	}
	if !strings.HasPrefix(hash, "$argon2id$") {
		t.Errorf("stored password_hash = %q, want prefix %q", hash, "$argon2id$")
	}

	var got api.Me
	if res := send(t, ts, http.MethodGet, "/members/me", nil, "", sessionID, &got); res.StatusCode != http.StatusOK {
		t.Fatalf("GET /members/me status = %d, want %d", res.StatusCode, http.StatusOK)
	}
	if got != me {
		t.Errorf("GET /members/me = %+v, want %+v", got, me)
	}
}

func TestSignUp_Duplicate(t *testing.T) {
	tests := []struct {
		name     string
		email    string
		nickname string
		want     []api.FieldError
	}{
		{
			name: "both", email: "MINJI@example.com", nickname: "푸른고래",
			want: []api.FieldError{{Field: api.Email, Reason: api.Duplicate}, {Field: api.Nickname, Reason: api.Duplicate}},
		},
		{
			name: "email", email: "minji@example.com", nickname: "다른고래",
			want: []api.FieldError{{Field: api.Email, Reason: api.Duplicate}},
		},
		{
			name: "nickname", email: "other@example.com", nickname: "푸른고래",
			want: []api.FieldError{{Field: api.Nickname, Reason: api.Duplicate}},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			ts, pool := newTestServer(t)
			testdb.InsertMemberWithPassword(t, pool, "minji@example.com", "푸른고래", "hiking2026")

			var e api.Error
			res := send(t, ts, http.MethodPost, "/members",
				signUpBody(tt.email, tt.nickname, "hiking2026", "hiking2026"), testOrigin, "", &e)
			if res.StatusCode != http.StatusConflict {
				t.Errorf("POST /members status = %d, want %d", res.StatusCode, http.StatusConflict)
			}
			if got := fieldsOf(e); !slices.Equal(got, tt.want) {
				t.Errorf("POST /members fields = %v, want %v", got, tt.want)
			}
			if got := countMembers(t, pool); got != 1 {
				t.Errorf("members count = %d, want 1", got)
			}
		})
	}
}

func TestSignUp_InvalidInput(t *testing.T) {
	tests := []struct {
		name string
		body api.SignUpRequest
		want []api.FieldError
	}{
		{"email format", signUpBody("minji.park@example", "푸른고래", "hiking2026", "hiking2026"),
			[]api.FieldError{{Field: api.Email, Reason: api.Invalid}}},
		{"nickname 1 char", signUpBody("minji@example.com", "별", "hiking2026", "hiking2026"),
			[]api.FieldError{{Field: api.Nickname, Reason: api.Invalid}}},
		{"nickname 13 chars", signUpBody("minji@example.com", "가나다라마바사아자차카타파", "hiking2026", "hiking2026"),
			[]api.FieldError{{Field: api.Nickname, Reason: api.Invalid}}},
		{"password 7 chars", signUpBody("minji@example.com", "푸른고래", "abcdefg", "abcdefg"),
			[]api.FieldError{{Field: api.Password, Reason: api.Invalid}}},
		{"password letters only", signUpBody("minji@example.com", "푸른고래", "abcdefgh", "abcdefgh"),
			[]api.FieldError{{Field: api.Password, Reason: api.Invalid}}},
		{"NUL in email and nickname", signUpBody("min\x00ji@example.com", "푸른\x00고래", "hiking2026", "hiking2026"),
			[]api.FieldError{{Field: api.Email, Reason: api.Invalid}, {Field: api.Nickname, Reason: api.Invalid}}},
		{"confirm mismatch", signUpBody("minji@example.com", "푸른고래", "hiking2026", "hiking2027"),
			[]api.FieldError{{Field: api.PasswordConfirm, Reason: api.Mismatch}}},
		{"all four", signUpBody("minji.park@example", "별", "abcdefg", "abcdefgh"),
			[]api.FieldError{
				{Field: api.Email, Reason: api.Invalid},
				{Field: api.Nickname, Reason: api.Invalid},
				{Field: api.Password, Reason: api.Invalid},
				{Field: api.PasswordConfirm, Reason: api.Mismatch},
			}},
		// 입력값이 틀리면 중복이어도 400이다(plan.md 3절 "가입 검사 순서").
		{"invalid with duplicate email", signUpBody("taken@example.com", "별", "hiking2026", "hiking2026"),
			[]api.FieldError{{Field: api.Nickname, Reason: api.Invalid}}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			ts, pool := newTestServer(t)
			testdb.InsertMemberWithPassword(t, pool, "taken@example.com", "기존회원", "hiking2026")

			var e api.Error
			res := send(t, ts, http.MethodPost, "/members", tt.body, testOrigin, "", &e)
			if res.StatusCode != http.StatusBadRequest {
				t.Errorf("POST /members status = %d, want %d", res.StatusCode, http.StatusBadRequest)
			}
			if got := fieldsOf(e); !slices.Equal(got, tt.want) {
				t.Errorf("POST /members fields = %v, want %v", got, tt.want)
			}
			if got := countMembers(t, pool); got != 1 {
				t.Errorf("members count = %d, want 1", got)
			}
		})
	}
}

func TestSignUp_ConcurrentSameEmail(t *testing.T) {
	ts, pool := newTestServer(t)

	const n = 5
	statuses := make([]int, n)
	errs := make([]api.Error, n)
	var wg sync.WaitGroup
	for i := range n {
		wg.Go(func() {
			nickname := "고래" + string(rune('가'+i))
			body := signUpBody("minji@example.com", nickname, "hiking2026", "hiking2026")
			b, _ := json.Marshal(body)
			req, _ := http.NewRequest(http.MethodPost, ts.URL+"/members", bytes.NewReader(b))
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("Origin", testOrigin)
			res, err := http.DefaultClient.Do(req)
			if err != nil {
				t.Errorf("POST /members: %v", err)
				return
			}
			defer func() { _ = res.Body.Close() }()
			statuses[i] = res.StatusCode
			if res.StatusCode != http.StatusCreated {
				_ = json.NewDecoder(res.Body).Decode(&errs[i])
			}
		})
	}
	wg.Wait()

	created := 0
	for i, s := range statuses {
		switch s {
		case http.StatusCreated:
			created++
		case http.StatusConflict:
			want := []api.FieldError{{Field: api.Email, Reason: api.Duplicate}}
			if got := fieldsOf(errs[i]); !slices.Equal(got, want) {
				t.Errorf("concurrent POST /members fields = %v, want %v", got, want)
			}
		default:
			t.Errorf("concurrent POST /members status = %d, want %d or %d", s, http.StatusCreated, http.StatusConflict)
		}
	}
	if created != 1 {
		t.Errorf("concurrent POST /members created = %d, want 1", created)
	}
	if got := countMembers(t, pool); got != 1 {
		t.Errorf("members count = %d, want 1", got)
	}
}

func TestSignUp_Origin(t *testing.T) {
	for _, origin := range []string{"", "http://evil.example.com"} {
		ts, pool := newTestServer(t)
		var e api.Error
		res := send(t, ts, http.MethodPost, "/members",
			signUpBody("minji@example.com", "푸른고래", "hiking2026", "hiking2026"), origin, "", &e)
		if res.StatusCode != http.StatusForbidden {
			t.Errorf("POST /members (Origin %q) status = %d, want %d", origin, res.StatusCode, http.StatusForbidden)
		}
		if got := countMembers(t, pool); got != 0 {
			t.Errorf("POST /members (Origin %q) members count = %d, want 0", origin, got)
		}
	}
}

func TestSignUp_LoggedIn(t *testing.T) {
	ts, pool := newTestServer(t)
	id := testdb.InsertMemberWithPassword(t, pool, "minji@example.com", "푸른고래", "hiking2026")
	sessionID := testdb.InsertSession(t, pool, id, time.Now().Add(time.Hour))

	var e api.Error
	res := send(t, ts, http.MethodPost, "/members",
		signUpBody("other@example.com", "다른고래", "hiking2026", "hiking2026"), testOrigin, sessionID, &e)
	if res.StatusCode != http.StatusForbidden {
		t.Errorf("POST /members (logged in) status = %d, want %d", res.StatusCode, http.StatusForbidden)
	}
	if got := countMembers(t, pool); got != 1 {
		t.Errorf("members count = %d, want 1", got)
	}
}

func TestGetMe_NotLoggedIn(t *testing.T) {
	ts, pool := newTestServer(t)
	id := testdb.InsertMemberWithPassword(t, pool, "minji@example.com", "푸른고래", "hiking2026")
	expired := testdb.InsertSession(t, pool, id, time.Now().Add(-time.Second))

	tests := []struct {
		name      string
		sessionID string
	}{
		{"no cookie", ""},
		{"unknown session", "unknown-session-id"},
		{"expired session", expired},
	}
	for _, tt := range tests {
		var e api.Error
		res := send(t, ts, http.MethodGet, "/members/me", nil, "", tt.sessionID, &e)
		if res.StatusCode != http.StatusUnauthorized {
			t.Errorf("GET /members/me (%s) status = %d, want %d", tt.name, res.StatusCode, http.StatusUnauthorized)
		}
	}
}
