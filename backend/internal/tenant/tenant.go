package tenant

import (
	"context"
	"errors"
	"fmt"
	"net/http"

	"github.com/jackc/pgx/v5"
)

const (
	noID        = "00000000-0000-0000-0000-000000000000"
	connKeyName = "tenant.scope"
)

var ErrNoScope = errors.New("tenant: context has no organization scope")

type scopeKey struct{}

type scope struct{ org, user string }

func from(ctx context.Context) (scope, bool) {
	s, ok := ctx.Value(scopeKey{}).(scope)
	return s, ok
}

func Scoped(ctx context.Context) bool {
	_, ok := from(ctx)
	return ok
}

func WithOrg(ctx context.Context, orgID string) context.Context {
	s, _ := from(ctx)
	if s.org = orgID; orgID == "" {
		s.org = noID
	}
	return context.WithValue(ctx, scopeKey{}, s)
}

func WithMember(ctx context.Context, orgID, userID string) context.Context {
	if orgID == "" {
		orgID = noID
	}
	return context.WithValue(ctx, scopeKey{}, scope{org: orgID, user: userID})
}

func AllOrgs(ctx context.Context) context.Context {
	return context.WithValue(ctx, scopeKey{}, scope{})
}

func AllOrgsHandler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(w, r.WithContext(AllOrgs(r.Context())))
	})
}

func BindConn(ctx context.Context, conn *pgx.Conn) (bool, error) {
	s, ok := from(ctx)
	if !ok {
		return true, ErrNoScope
	}
	data := conn.PgConn().CustomData()
	if current, _ := data[connKeyName].(scope); current == s {
		return true, nil
	}
	if _, err := conn.Exec(ctx, `SELECT set_config('app.org_id', $1, false), set_config('app.user_id', $2, false)`, s.org, s.user); err != nil {
		return false, fmt.Errorf("tenant: bind connection: %w", err)
	}
	data[connKeyName] = s
	return true, nil
}

func InOrg(ctx context.Context, tx pgx.Tx, orgID string, fn func() error) error {
	s, _ := from(ctx)
	if s.org == "" || s.org == orgID {
		return fn()
	}
	const set = `SELECT set_config('app.org_id', $1, true)`
	if _, err := tx.Exec(ctx, set, orgID); err != nil {
		return fmt.Errorf("tenant: enter organization: %w", err)
	}
	if err := fn(); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, set, s.org); err != nil {
		return fmt.Errorf("tenant: leave organization: %w", err)
	}
	return nil
}

func InAllOrgs(ctx context.Context, tx pgx.Tx, fn func() error) error {
	return InOrg(ctx, tx, "", fn)
}
