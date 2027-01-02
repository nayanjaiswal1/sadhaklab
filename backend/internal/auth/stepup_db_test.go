package auth

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/nayanjaiswal1/kit/totp"

	"golang.org/x/crypto/bcrypt"
)

func TestVerifyStepUp(t *testing.T) {
	h, userID := newMFAHandler(t)
	ctx := context.Background()

	check := func(password, code string) int {
		rec := httptest.NewRecorder()
		if h.VerifyStepUp(rec, httptest.NewRequest(http.MethodPost, "/", nil), userID, password, code) {
			return http.StatusOK
		}
		return rec.Code
	}

	if got := check("", ""); got != http.StatusForbidden {
		t.Fatalf("no factors, no session: got %d, want 403", got)
	}

	hash, err := bcrypt.GenerateFromPassword([]byte("s3cret-pass"), bcrypt.MinCost)
	if err != nil {
		t.Fatalf("hash: %v", err)
	}
	if _, err := h.pool.Exec(ctx, `UPDATE users SET password_hash = $2 WHERE id = $1`, userID, string(hash)); err != nil {
		t.Fatalf("set password: %v", err)
	}
	if got := check("wrong", ""); got != http.StatusForbidden {
		t.Fatalf("wrong password: got %d, want 403", got)
	}
	if got := check("s3cret-pass", ""); got != http.StatusOK {
		t.Fatalf("right password: got %d, want pass", got)
	}

	secret, _ := enrol(t, h, userID)
	if got := check("s3cret-pass", ""); got != http.StatusForbidden {
		t.Fatalf("mfa without code: got %d, want 403", got)
	}
	code := totp.Code(secret, time.Now().Unix()/totp.Period+1)
	if got := check("s3cret-pass", code); got != http.StatusOK {
		t.Fatalf("password + code: got %d, want pass", got)
	}
}

func TestVerifyStepUp_SocialOnlyAccount(t *testing.T) {
	h, userID := newMFAHandler(t)
	ctx := context.Background()
	check := func(code, sessionID string) (int, string) {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodPost, "/", nil)
		req = req.WithContext(SetClaims(req.Context(), &Claims{UserID: userID, SessionID: sessionID}))
		if h.VerifyStepUp(rec, req, userID, "", code) {
			return http.StatusOK, ""
		}
		return rec.Code, rec.Body.String()
	}

	if _, err := h.pool.Exec(ctx, `UPDATE users SET email_verified = true WHERE id = $1`, userID); err != nil {
		t.Fatalf("verify email: %v", err)
	}
	if got, body := check("", ""); got != http.StatusForbidden || !strings.Contains(body, "step_up_code_required") {
		t.Fatalf("no code: got %d %s, want 403 step_up_code_required", got, body)
	}
	_, code, err := issueEmailCode(ctx, h.pool, stepUpPurpose, userID, stepUpCodeTTL, stepUpCodeTTL)
	if err != nil {
		t.Fatalf("issue code: %v", err)
	}
	wrong := "000000"
	if code == wrong {
		wrong = "111111"
	}
	if got, _ := check(wrong, ""); got != http.StatusForbidden {
		t.Fatalf("wrong code: got %d, want 403", got)
	}
	if got, body := check(code, ""); got != http.StatusOK {
		t.Fatalf("right code: got %d %s, want pass", got, body)
	}
	if got, _ := check(code, ""); got != http.StatusForbidden {
		t.Fatalf("reused code: got %d, want 403", got)
	}

	if _, err := h.pool.Exec(ctx, `UPDATE users SET email_verified = false WHERE id = $1`, userID); err != nil {
		t.Fatalf("unverify email: %v", err)
	}
	var family string
	if err := h.pool.QueryRow(ctx,
		`INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at, created_at)
		 VALUES ($1, 'step-up', gen_random_uuid(), now() + interval '1 hour', now() - interval '1 hour') RETURNING family_id::text`, userID,
	).Scan(&family); err != nil {
		t.Fatalf("seed session: %v", err)
	}
	if got, body := check("", family); got != http.StatusForbidden || !strings.Contains(body, "step_up_sign_in_required") {
		t.Fatalf("old session: got %d %s, want 403 step_up_sign_in_required", got, body)
	}
	if _, err := h.pool.Exec(ctx, `UPDATE refresh_tokens SET created_at = now() WHERE family_id::text = $1`, family); err != nil {
		t.Fatalf("freshen session: %v", err)
	}
	if got, body := check("", family); got != http.StatusOK {
		t.Fatalf("recent session: got %d %s, want pass", got, body)
	}
}
