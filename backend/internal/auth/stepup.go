package auth

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"

	"github.com/nayanjaiswal1/kit/authtoken"
	"github.com/nayanjaiswal1/kit/httputil"
)

type StepUp func(w http.ResponseWriter, r *http.Request, userID, password, code string) bool

const (
	stepUpPurpose       = "step_up"
	stepUpCodeTTL       = 15 * time.Minute
	stepUpRecentSignIn  = 10 * time.Minute
	stepUpFailed        = "Verification failed."
	stepUpCodeRequired  = "Enter the 6-digit code we emailed you."
	stepUpCodeInvalid   = "Invalid or expired code. Ask for a new one."
	stepUpReauthMessage = "Your account has no verified email address, so we can't send you a code. Sign out, sign in again, and retry within 10 minutes."
)

type stepUpFactors struct {
	Password  bool `json:"password"`
	MFA       bool `json:"mfa"`
	EmailCode bool `json:"email_code"`

	hash  string
	email string
}

func (h *Handler) loadStepUpFactors(ctx context.Context, userID string) (stepUpFactors, error) {
	var f stepUpFactors
	var verified bool
	if err := h.pool.QueryRow(ctx,
		`SELECT COALESCE(password_hash, ''), email, email_verified FROM users WHERE id = $1`, userID,
	).Scan(&f.hash, &f.email, &verified); err != nil {
		return stepUpFactors{}, fmt.Errorf("auth: load step-up factors: %w", err)
	}
	mfa, err := h.mfaEnabled(ctx, userID)
	if err != nil {
		return stepUpFactors{}, fmt.Errorf("auth: load step-up factors: %w", err)
	}
	f.Password, f.MFA = f.hash != "", mfa
	f.EmailCode = !f.Password && !f.MFA && verified && !strings.HasSuffix(f.email, placeholderEmailSuffix)
	return f, nil
}

func (h *Handler) VerifyStepUp(w http.ResponseWriter, r *http.Request, userID, password, code string) bool {
	f, err := h.loadStepUpFactors(r.Context(), userID)
	if err != nil {
		slog.Error("auth: step-up", "error", err)
		httputil.WriteError(w, http.StatusInternalServerError, stepUpFailed)
		return false
	}
	code = strings.TrimSpace(code)
	if !f.Password && !f.MFA && !f.EmailCode {
		return h.requireRecentSignIn(w, r)
	}
	if f.EmailCode && code == "" {
		httputil.WriteErrorCode(w, http.StatusForbidden, "step_up_code_required", stepUpCodeRequired)
		return false
	}
	if h.mfaLimited(w, r, userID) {
		return false
	}
	if f.EmailCode {
		return h.redeemStepUpCode(w, r, userID, f.email, code)
	}
	if f.Password && bcrypt.CompareHashAndPassword([]byte(f.hash), []byte(password)) != nil {
		httputil.WriteError(w, http.StatusForbidden, "Incorrect password.")
		return false
	}
	if f.MFA {
		if _, err := h.checkSecondFactor(r.Context(), userID, code); err != nil {
			if errors.Is(err, errMFABadCode) {
				httputil.WriteError(w, http.StatusForbidden, "Invalid two-factor code.")
				return false
			}
			slog.Error("auth: step-up second factor", "error", err)
			httputil.WriteError(w, http.StatusInternalServerError, stepUpFailed)
			return false
		}
	}
	return true
}

func (h *Handler) redeemStepUpCode(w http.ResponseWriter, r *http.Request, userID, email, code string) bool {
	tokenHash, _, ok, err := checkEmailCode(r.Context(), h.pool, stepUpPurpose, email, code)
	if err == nil && ok {
		_, _, err = consumeAuthToken(r.Context(), h.pool, stepUpPurpose, tokenHash)
		if errors.Is(err, pgx.ErrNoRows) {
			ok, err = false, nil
		}
	}
	if err != nil {
		slog.Error("auth: step-up code", "user_id", userID, "error", err)
		httputil.WriteError(w, http.StatusInternalServerError, stepUpFailed)
		return false
	}
	if !ok {
		httputil.WriteError(w, http.StatusForbidden, stepUpCodeInvalid)
		return false
	}
	return true
}

func (h *Handler) requireRecentSignIn(w http.ResponseWriter, r *http.Request) bool {
	claims, ok := GetClaims(r.Context())
	recent := false
	if ok && claims.SessionID != "" {
		if err := h.pool.QueryRow(r.Context(),
			`SELECT COALESCE(min(created_at) > now() - make_interval(secs => $3), false)
			   FROM refresh_tokens WHERE family_id::text = $1 AND user_id = $2`,
			claims.SessionID, claims.UserID, stepUpRecentSignIn.Seconds(),
		).Scan(&recent); err != nil {
			slog.Error("auth: step-up session age", "error", err)
			httputil.WriteError(w, http.StatusInternalServerError, stepUpFailed)
			return false
		}
	}
	if !recent {
		httputil.WriteErrorCode(w, http.StatusForbidden, "step_up_sign_in_required", stepUpReauthMessage)
	}
	return recent
}

func (h *Handler) HandleStepUpFactors(w http.ResponseWriter, r *http.Request) {
	claims, ok := RequireClaims(w, r)
	if !ok {
		return
	}
	f, err := h.loadStepUpFactors(r.Context(), claims.UserID)
	if err != nil {
		slog.Error("auth: step-up factors", "error", err)
		httputil.WriteError(w, http.StatusInternalServerError, "Failed to load status.")
		return
	}
	httputil.WriteJSON(w, http.StatusOK, f)
}

func (h *Handler) HandleStepUpCode(w http.ResponseWriter, r *http.Request) {
	claims, ok := RequireClaims(w, r)
	if !ok || h.limitByAccount(w, r, "step-up-code", claims.UserID) {
		return
	}
	f, err := h.loadStepUpFactors(r.Context(), claims.UserID)
	if err != nil {
		slog.Error("auth: step-up code", "error", err)
		httputil.WriteError(w, http.StatusInternalServerError, "Could not send the code.")
		return
	}
	if !f.EmailCode {
		httputil.WriteError(w, http.StatusConflict, "This account doesn't confirm by email code.")
		return
	}
	if err := h.queueStepUpCode(r.Context(), claims.UserID, f.email); err != nil {
		slog.Error("auth: step-up code", "error", err)
		httputil.WriteError(w, http.StatusInternalServerError, "Could not send the code.")
		return
	}
	httputil.WriteJSON(w, http.StatusOK, map[string]string{"message": "We emailed you a 6-digit code."})
}

func (h *Handler) queueStepUpCode(ctx context.Context, userID, email string) error {
	tx, err := h.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("auth: step-up code: begin tx: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	token, code, err := issueEmailCode(ctx, tx, stepUpPurpose, userID, stepUpCodeTTL, stepUpCodeTTL)
	if err != nil {
		return err
	}
	if err := enqueueEmailJob(ctx, tx, emailTypeStepUpCode, email,
		map[string]any{"code": code}, emailTypeStepUpCode+":"+authtoken.Hash(token)); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("auth: step-up code: commit: %w", err)
	}
	return nil
}

type stepUpBody struct {
	Password string `json:"password"`
	Code     string `json:"code"`
}

func (h *Handler) requireStepUp(w http.ResponseWriter, r *http.Request, userID string) bool {
	var req stepUpBody
	return httputil.DecodeJSON(w, r, &req) && h.VerifyStepUp(w, r, userID, req.Password, req.Code)
}
