package errtext

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"

	"github.com/nayanjaiswal1/kit/httputil"
)

func TestMessage(t *testing.T) {
	invalid := errors.New("coupons: invalid input")
	conflict := errors.New("conflict")
	inUse := errors.New("labauthor: block is used by a recipe or build")
	cases := []struct {
		name          string
		err, sentinel error
		want          string
	}{
		{"detail only", fmt.Errorf("%w: a percent discount must be between 1 and 100", invalid), invalid, "A percent discount must be between 1 and 100."},
		{"wrapped twice", fmt.Errorf("coupons.Create: %w", fmt.Errorf("coupons.tx: %w: that code is taken", invalid)), invalid, "That code is taken."},
		{"no detail", fmt.Errorf("coupons.Create: %w", invalid), invalid, "Check what you entered and try again."},
		{"package prefix in the detail", fmt.Errorf("%w: %v", conflict, errors.New("gitlab: this student is already on a team")), conflict, "This student is already on a team."},
		{"readable sentinel", fmt.Errorf("labauthor.Yank: %w", inUse), inUse, "Block is used by a recipe or build."},
		{"category without detail", conflict, conflict, "This conflicts with a recent change. Reload and try again."},
	}
	for _, tc := range cases {
		if got := Message(tc.err, tc.sentinel); got != tc.want {
			t.Errorf("%s: got %q, want %q", tc.name, got, tc.want)
		}
	}
}

func TestWriteDomainErrorNeverLeaksInternalCauses(t *testing.T) {
	invalid := errors.New("coupons: invalid input")
	write := DomainErrorWriter(map[error]httputil.ErrSpec{invalid: {Status: http.StatusUnprocessableEntity}}, "Something went wrong.")
	for name, err := range map[string]error{
		"database":  fmt.Errorf("%w: %w", invalid, &pgconn.PgError{Code: "23514", Message: "violates check constraint secret_check"}),
		"timeout":   fmt.Errorf("%w: %w", invalid, context.DeadlineExceeded),
		"unmatched": errors.New("coupons: create: dial tcp 10.0.0.1:5432"),
	} {
		rec := httptest.NewRecorder()
		write(rec, err)
		if body := strings.TrimSpace(rec.Body.String()); body != `{"error":"Something went wrong."}` {
			t.Errorf("%s: body = %s", name, body)
		}
	}
}
