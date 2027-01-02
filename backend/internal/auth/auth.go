// Package auth는 회원가입과 로그인에서 쓰는 입력값 검사, 비밀번호 해시, 세션 ID를 다룬다.
// 값의 규칙은 docs/specs/community-board/member-auth/data-model.md(Member, "입력값 규칙", Session)다.
package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"

	"golang.org/x/crypto/argon2"

	"community-board/backend/internal/api"
)

// NormalizeEmail은 앞뒤 공백을 지우고 소문자로 바꾼다(Member.email, CB-D-019).
func NormalizeEmail(s string) string {
	return strings.ToLower(strings.TrimSpace(s))
}

// ValidEmail은 정규화한 이메일이 Member.email의 형식과 길이에 맞는지 본다.
func ValidEmail(email string) bool {
	if utf8.RuneCountInString(email) > 100 || strings.ContainsFunc(email, unicode.IsSpace) || strings.ContainsRune(email, 0) {
		return false
	}
	local, domain, ok := strings.Cut(email, "@")
	if !ok || local == "" || strings.Contains(domain, "@") {
		return false
	}
	parts := strings.Split(domain, ".")
	return len(parts) >= 2 && !slices.Contains(parts, "")
}

// NormalizeNickname은 앞뒤 공백을 지운다. 대소문자는 바꾸지 않는다(Member.nickname).
func NormalizeNickname(s string) string {
	return strings.TrimSpace(s)
}

// ValidNickname은 정규화한 닉네임이 2~12자인지 본다(Member.nickname). 널 문자는 DB의 text에 담을 수 없어 받지 않는다.
func ValidNickname(nickname string) bool {
	n := utf8.RuneCountInString(nickname)
	return n >= 2 && n <= 12 && !strings.ContainsRune(nickname, 0)
}

// ValidPassword는 비밀번호가 8자 이상이고 영문과 숫자를 1자 이상씩 포함하는지 본다("입력값 규칙" password, CB-D-018).
func ValidPassword(password string) bool {
	if utf8.RuneCountInString(password) < 8 {
		return false
	}
	isLetter := func(r rune) bool { return r < utf8.RuneSelf && unicode.IsLetter(r) }
	isDigit := func(r rune) bool { return r >= '0' && r <= '9' }
	return strings.ContainsFunc(password, isLetter) && strings.ContainsFunc(password, isDigit)
}

// SignUpInput은 가입 요청의 입력값이다.
type SignUpInput struct {
	Email           string
	Nickname        string
	Password        string
	PasswordConfirm string
}

// ValidateSignUp은 이메일과 닉네임을 정규화하고, 규칙에 맞지 않는 입력창을 모두 돌려준다.
// 중복은 보지 않는다(plan.md 3절 "가입 검사 순서").
func ValidateSignUp(in SignUpInput) (SignUpInput, []api.FieldError) {
	in.Email = NormalizeEmail(in.Email)
	in.Nickname = NormalizeNickname(in.Nickname)
	var errs []api.FieldError
	if !ValidEmail(in.Email) {
		errs = append(errs, api.FieldError{Field: api.Email, Reason: api.Invalid})
	}
	if !ValidNickname(in.Nickname) {
		errs = append(errs, api.FieldError{Field: api.Nickname, Reason: api.Invalid})
	}
	if !ValidPassword(in.Password) {
		errs = append(errs, api.FieldError{Field: api.Password, Reason: api.Invalid})
	}
	if in.PasswordConfirm != in.Password {
		errs = append(errs, api.FieldError{Field: api.PasswordConfirm, Reason: api.Mismatch})
	}
	return in, errs
}

// Argon2id 파라미터(docs ADR-0008).
const (
	argonMemory  = 19456 // KiB
	argonTime    = 2
	argonThreads = 1
	argonKeyLen  = 32
	argonSaltLen = 16
)

var b64 = base64.RawStdEncoding

// HashPassword는 비밀번호를 Argon2id로 해시해 PHC 문자열로 돌려준다.
func HashPassword(password string) (string, error) {
	salt := make([]byte, argonSaltLen)
	if _, err := rand.Read(salt); err != nil {
		return "", fmt.Errorf("read salt: %w", err)
	}
	key := argon2.IDKey([]byte(password), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
	return fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s",
		argon2.Version, argonMemory, argonTime, argonThreads, b64.EncodeToString(salt), b64.EncodeToString(key)), nil
}

// VerifyPassword는 PHC 문자열의 파라미터로 비밀번호를 해시해 상수 시간으로 비교한다.
// 형식이 틀린 해시는 거짓이다.
func VerifyPassword(hash, password string) bool {
	parts := strings.Split(hash, "$")
	if len(parts) != 6 || parts[1] != "argon2id" {
		return false
	}
	var version int
	if _, err := fmt.Sscanf(parts[2], "v=%d", &version); err != nil || version != argon2.Version {
		return false
	}
	var memory, time uint32
	var threads uint8
	if _, err := fmt.Sscanf(parts[3], "m=%d,t=%d,p=%d", &memory, &time, &threads); err != nil {
		return false
	}
	salt, err := b64.DecodeString(parts[4])
	if err != nil {
		return false
	}
	want, err := b64.DecodeString(parts[5])
	if err != nil || len(want) == 0 {
		return false
	}
	got := argon2.IDKey([]byte(password), salt, time, memory, threads, uint32(len(want))) //nolint:gosec // DB에 저장한 해시의 길이라 uint32를 넘지 않는다.
	return subtle.ConstantTimeCompare(got, want) == 1
}

// NewSessionID는 crypto/rand의 32바이트를 base64url(패딩 없음)로 바꾼 세션 ID를 만든다(data-model.md Session).
func NewSessionID() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("read session id: %w", err)
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

// HashSessionID는 DB에 저장하는 세션 ID의 SHA-256이다(Session.tokenHash).
func HashSessionID(id string) []byte {
	h := sha256.Sum256([]byte(id))
	return h[:]
}
