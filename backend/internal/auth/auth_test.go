package auth

import (
	"crypto/sha256"
	"encoding/base64"
	"slices"
	"strings"
	"testing"

	"community-board/backend/internal/api"
)

func TestNormalizeEmail(t *testing.T) {
	if got, want := NormalizeEmail(" Minji@Example.COM "), "minji@example.com"; got != want {
		t.Errorf("NormalizeEmail(%q) = %q, want %q", " Minji@Example.COM ", got, want)
	}
}

func TestValidEmail(t *testing.T) {
	// 100자: 앞부분 88자 + "@example.com"(12자).
	email100 := strings.Repeat("a", 88) + "@example.com"
	tests := []struct {
		email string
		want  bool
	}{
		{"name@example.com", true},
		{"minji.park@mail.example.co.kr", true},
		{email100, true},
		{"a" + email100, false},
		{"name@example", false},
		{"@example.com", false},
		{"a b@example.com", false},
		{"a@@example.com", false},
		{"name@.example.com", false},
		{"name@example.", false},
		{"", false},
	}
	for _, tt := range tests {
		if got := ValidEmail(tt.email); got != tt.want {
			t.Errorf("ValidEmail(%q) = %v, want %v", tt.email, got, tt.want)
		}
	}
}

func TestNormalizeNickname(t *testing.T) {
	if got, want := NormalizeNickname("  푸른고래 "), "푸른고래"; got != want {
		t.Errorf("NormalizeNickname(%q) = %q, want %q", "  푸른고래 ", got, want)
	}
}

func TestValidNickname(t *testing.T) {
	tests := []struct {
		nickname string
		want     bool
	}{
		{"별", false},
		{"별빛", true},
		{"가나다라마바사아자차카타", true},   // 12자
		{"가나다라마바사아자차카타파", false}, // 13자
		{"abcdefghijkl", true},
		{"abcdefghijklm", false},
		{"", false},
	}
	for _, tt := range tests {
		if got := ValidNickname(tt.nickname); got != tt.want {
			t.Errorf("ValidNickname(%q) = %v, want %v", tt.nickname, got, tt.want)
		}
	}
}

func TestValidPassword(t *testing.T) {
	tests := []struct {
		password string
		want     bool
	}{
		{"abcd123", false},  // 7자
		{"abcdefgh", false}, // 영문만
		{"12345678", false}, // 숫자만
		{"abcd1234", true},
		{"abcd123!", true}, // 다른 문자도 허용(CB-D-018)
		{"비밀번호입니다1a", true},
		{"", false},
	}
	for _, tt := range tests {
		if got := ValidPassword(tt.password); got != tt.want {
			t.Errorf("ValidPassword(%q) = %v, want %v", tt.password, got, tt.want)
		}
	}
}

func TestValidateSignUp_Valid(t *testing.T) {
	in := SignUpInput{Email: " Minji@Example.com", Nickname: " 푸른고래 ", Password: "hiking2026", PasswordConfirm: "hiking2026"}
	got, errs := ValidateSignUp(in)
	if len(errs) != 0 {
		t.Errorf("ValidateSignUp(%+v) errors = %v, want none", in, errs)
	}
	want := SignUpInput{Email: "minji@example.com", Nickname: "푸른고래", Password: "hiking2026", PasswordConfirm: "hiking2026"}
	if got != want {
		t.Errorf("ValidateSignUp(%+v) = %+v, want %+v", in, got, want)
	}
}

func TestValidateSignUp_Mismatch(t *testing.T) {
	in := SignUpInput{Email: "minji@example.com", Nickname: "푸른고래", Password: "hiking2026", PasswordConfirm: "hiking2027"}
	_, errs := ValidateSignUp(in)
	want := []api.FieldError{{Field: api.PasswordConfirm, Reason: api.Mismatch}}
	if !slices.Equal(errs, want) {
		t.Errorf("ValidateSignUp(%+v) errors = %v, want %v", in, errs, want)
	}
}

func TestValidateSignUp_AllInvalid(t *testing.T) {
	in := SignUpInput{Email: "minji.park@example", Nickname: "별", Password: "abcdefg", PasswordConfirm: "abcdefgh"}
	_, errs := ValidateSignUp(in)
	want := []api.FieldError{
		{Field: api.Email, Reason: api.Invalid},
		{Field: api.Nickname, Reason: api.Invalid},
		{Field: api.Password, Reason: api.Invalid},
		{Field: api.PasswordConfirm, Reason: api.Mismatch},
	}
	if !slices.Equal(errs, want) {
		t.Errorf("ValidateSignUp(%+v) errors = %v, want %v", in, errs, want)
	}
}

func TestHashPassword(t *testing.T) {
	h1, err := HashPassword("hiking2026")
	if err != nil {
		t.Fatalf("HashPassword: %v", err)
	}
	h2, err := HashPassword("hiking2026")
	if err != nil {
		t.Fatalf("HashPassword: %v", err)
	}
	const prefix = "$argon2id$v=19$m=19456,t=2,p=1$"
	if !strings.HasPrefix(h1, prefix) {
		t.Errorf("HashPassword() = %q, want prefix %q", h1, prefix)
	}
	if h1 == h2 {
		t.Errorf("HashPassword() twice = %q, want different salts", h1)
	}
	if !VerifyPassword(h1, "hiking2026") {
		t.Errorf("VerifyPassword(hash, correct) = false, want true")
	}
	if VerifyPassword(h1, "hiking2027") {
		t.Errorf("VerifyPassword(hash, wrong) = true, want false")
	}
	if VerifyPassword("x", "hiking2026") {
		t.Errorf("VerifyPassword(malformed, _) = true, want false")
	}
}

func TestNewSessionID(t *testing.T) {
	id1, err := NewSessionID()
	if err != nil {
		t.Fatalf("NewSessionID: %v", err)
	}
	id2, err := NewSessionID()
	if err != nil {
		t.Fatalf("NewSessionID: %v", err)
	}
	raw, err := base64.RawURLEncoding.DecodeString(id1)
	if err != nil || len(raw) != 32 {
		t.Errorf("NewSessionID() = %q, want base64url of 32 bytes (decoded %d bytes, err %v)", id1, len(raw), err)
	}
	if id1 == id2 {
		t.Errorf("NewSessionID() twice = %q, want different", id1)
	}
	want := sha256.Sum256([]byte(id1))
	if got := HashSessionID(id1); !slices.Equal(got, want[:]) {
		t.Errorf("HashSessionID(%q) = %x, want %x", id1, got, want)
	}
}
