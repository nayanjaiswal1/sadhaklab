package tenant_test

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mindforge/backend/internal/orgpolicy"
	"github.com/mindforge/backend/internal/tenant"
	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
)

type fixture struct {
	owner, app         *pgxpool.Pool
	orgA, orgB, userID string
}

func setup(t *testing.T) fixture {
	t.Helper()
	owner, app := testdb.NewRestricted(t)
	cfg := app.Config()
	cfg.MaxConns, cfg.MinConns = 1, 0
	single, err := pgxpool.NewWithConfig(t.Context(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(single.Close)
	f := fixture{owner: owner, app: single}
	f.orgA = scan(t, owner, t.Context(), `INSERT INTO organizations (slug, name) VALUES ('rls-a', 'A') RETURNING id::text`)
	f.orgB = scan(t, owner, t.Context(), `INSERT INTO organizations (slug, name) VALUES ('rls-b', 'B') RETURNING id::text`)
	f.userID = scan(t, owner, t.Context(), `INSERT INTO users (email, name, email_verified) VALUES ('rls@`+testdomain.Domain+`', 'R', true) RETURNING id::text`)
	return f
}

func scan(t *testing.T, pool *pgxpool.Pool, ctx context.Context, sql string, args ...any) string {
	t.Helper()
	var v string
	if err := pool.QueryRow(ctx, sql, args...).Scan(&v); err != nil {
		t.Fatalf("%s: %v", sql, err)
	}
	return v
}

func affected(t *testing.T, pool *pgxpool.Pool, ctx context.Context, sql string, args ...any) int64 {
	t.Helper()
	tag, err := pool.Exec(ctx, sql, args...)
	if err != nil {
		t.Fatalf("%s: %v", sql, err)
	}
	return tag.RowsAffected()
}

func refused(t *testing.T, pool *pgxpool.Pool, ctx context.Context, sql string, args ...any) {
	t.Helper()
	_, err := pool.Exec(ctx, sql, args...)
	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) || pgErr.Code != "42501" {
		t.Errorf("%s: err = %v, want a row-level security refusal", sql, err)
	}
}

func TestOrgCannotTouchAnotherOrgsRows(t *testing.T) {
	f := setup(t)
	const insert = `INSERT INTO org_retention (org_id) VALUES ($1)`
	affected(t, f.owner, t.Context(), insert, f.orgB)
	a := tenant.WithOrg(t.Context(), f.orgA)

	refused(t, f.app, a, `INSERT INTO org_domains (org_id, domain, verification_token) VALUES ($1, 'b.example', 'x')`, f.orgB)
	affected(t, f.app, a, insert, f.orgA)
	refused(t, f.app, a, `UPDATE org_retention SET org_id = $1`, f.orgB)
	if got := scan(t, f.app, a, `SELECT string_agg(org_id::text, ',') FROM org_retention`); got != f.orgA {
		t.Errorf("unscoped read returned %s, want only %s", got, f.orgA)
	}
	if n := affected(t, f.app, a, `DELETE FROM org_retention`); n != 1 {
		t.Errorf("unscoped delete removed %d rows, want 1", n)
	}
	refused(t, f.app, a, insert, f.orgB)
	if got := scan(t, f.owner, t.Context(), `SELECT string_agg(org_id::text, ',') FROM org_retention`); got != f.orgB {
		t.Errorf("rows left = %s, want B's row untouched", got)
	}
}

func TestPooledConnectionFollowsTheRequest(t *testing.T) {
	f := setup(t)
	affected(t, f.owner, t.Context(), `INSERT INTO org_retention (org_id) VALUES ($1), ($2)`, f.orgA, f.orgB)
	for _, step := range []struct {
		name string
		ctx  context.Context
		want string
	}{
		{"org A", tenant.WithOrg(t.Context(), f.orgA), "1"},
		{"no request", t.Context(), "2"},
		{"org B", tenant.WithOrg(t.Context(), f.orgB), "1"},
		{"signed in without an org", tenant.WithOrg(t.Context(), ""), "0"},
		{"platform staff", tenant.AllOrgs(tenant.WithOrg(t.Context(), f.orgA)), "2"},
		{"org A again", tenant.WithOrg(t.Context(), f.orgA), "1"},
	} {
		if got := scan(t, f.app, step.ctx, `SELECT count(*)::text FROM org_retention`); got != step.want {
			t.Errorf("%s: sees %s rows, want %s", step.name, got, step.want)
		}
	}
}

func TestCrossOrgSideEffectsStillWork(t *testing.T) {
	f := setup(t)
	course := scan(t, f.owner, t.Context(), `INSERT INTO courses (org_id, creator_id, title, slug) VALUES ($1, $2, 'Course', 'rls-c') RETURNING id::text`, f.orgB, f.userID)
	affected(t, f.owner, t.Context(), `INSERT INTO webhook_endpoints (org_id, url, events, secret_ciphertext, created_by) VALUES ($1, 'https://example.com/h', ARRAY['enrollment.created'], 'x', $2)`, f.orgB, f.userID)
	a := tenant.WithOrg(t.Context(), f.orgA)

	affected(t, f.app, a, `INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, f.userID, course)
	affected(t, f.app, a, `INSERT INTO audit_logs (org_id, actor_user_id, action) VALUES ($1, $2, 'certificate.issued')`, f.orgB, f.userID)
	for _, table := range []string{"webhook_deliveries", "audit_logs"} {
		if got := scan(t, f.owner, t.Context(), `SELECT count(*)::text FROM `+table+` WHERE org_id = $1`, f.orgB); got != "1" {
			t.Errorf("%s: %s rows for B, want 1", table, got)
		}
		if got := scan(t, f.app, a, `SELECT count(*)::text FROM `+table); got != "0" {
			t.Errorf("%s: A sees %s rows of B", table, got)
		}
	}
}

func TestQueryWithoutScopeFails(t *testing.T) {
	owner, _ := testdb.NewRestricted(t)
	cfg := owner.Config()
	cfg.PrepareConn = tenant.BindConn
	pool, err := pgxpool.NewWithConfig(t.Context(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	if _, err := pool.Exec(t.Context(), `SELECT 1`); !errors.Is(err, tenant.ErrNoScope) {
		t.Errorf("err = %v, want ErrNoScope", err)
	}
	if _, err := pool.Exec(tenant.AllOrgs(t.Context()), `SELECT 1`); err != nil {
		t.Errorf("explicit all-organizations scope: %v", err)
	}
}

func TestOwnRowsStayVisibleAcrossOrgs(t *testing.T) {
	f := setup(t)
	other := scan(t, f.owner, t.Context(), `INSERT INTO users (email, name, email_verified) VALUES ('rls2@`+testdomain.Domain+`', 'R2', true) RETURNING id::text`)
	const note = `INSERT INTO notifications (org_id, user_id, type, title, dedupe_key) VALUES ($1, $2, 't', 'T', 'k')`
	affected(t, f.owner, t.Context(), note, f.orgB, f.userID)
	affected(t, f.owner, t.Context(), note, f.orgB, other)
	const event = `INSERT INTO calendar_events (org_id, created_by, event_type, title, starts_at) VALUES ($1, $2, 'custom', 'E', now()) RETURNING id::text`
	invited := scan(t, f.owner, t.Context(), event, f.orgB, other)
	scan(t, f.owner, t.Context(), event, f.orgB, other)
	affected(t, f.owner, t.Context(), `INSERT INTO calendar_event_attendees (event_id, user_id) VALUES ($1, $2)`, invited, f.userID)

	me := tenant.WithMember(t.Context(), f.orgA, f.userID)
	if got := scan(t, f.app, me, `SELECT string_agg(user_id::text, ',') FROM notifications`); got != f.userID {
		t.Errorf("notifications of %s visible, want only %s", got, f.userID)
	}
	if got := scan(t, f.app, me, `SELECT string_agg(id::text, ',') FROM calendar_events`); got != invited {
		t.Errorf("events %s visible, want only %s", got, invited)
	}
	if got := scan(t, f.app, tenant.WithOrg(t.Context(), f.orgA), `SELECT count(*)::text FROM notifications`); got != "0" {
		t.Errorf("another member of A sees %s notifications of B", got)
	}
}

func TestInOrgWritesThereAndComesBack(t *testing.T) {
	f := setup(t)
	a := tenant.WithOrg(t.Context(), f.orgA)
	const insert = `INSERT INTO org_retention (org_id) VALUES ($1)`
	err := pgx.BeginFunc(a, f.app, func(tx pgx.Tx) error {
		if err := tenant.InOrg(a, tx, f.orgB, func() error { _, err := tx.Exec(a, insert, f.orgB); return err }); err != nil {
			return err
		}
		var seen int
		if err := tx.QueryRow(a, `SELECT count(*) FROM org_retention`).Scan(&seen); err != nil {
			return err
		}
		if seen != 0 {
			t.Errorf("after InOrg, A sees %d rows of B", seen)
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	refused(t, f.app, a, insert, f.orgB)
}

func TestSignInRulesAreHiddenFromOtherOrgs(t *testing.T) {
	f := setup(t)
	affected(t, f.owner, t.Context(), `INSERT INTO org_auth_config (org_id, require_mfa) VALUES ($1, true)`, f.orgB)
	a := tenant.WithOrg(t.Context(), f.orgA)
	if got := scan(t, f.app, a, `SELECT count(*)::text FROM org_auth_config`); got != "0" {
		t.Errorf("A sees %s sign-in rules of B", got)
	}
	p, err := orgpolicy.LoadFrom(a, f.app, f.orgB)
	if err != nil || !p.RequireMFA {
		t.Errorf("policy = %+v, err = %v; switching organization must still see that MFA is required", p, err)
	}
}

func TestOrgTablesAreProtectedOrListed(t *testing.T) {
	f := setup(t)
	doc, err := os.ReadFile("../../../docs/core/tenant-row-security.md")
	if err != nil {
		t.Fatal(err)
	}
	_, left, ok := strings.Cut(string(doc), "## Tables left out")
	if !ok {
		t.Fatal("docs/core/tenant-row-security.md has no \"Tables left out\" section")
	}
	left, _, _ = strings.Cut(left, "\n## ")
	rows, err := f.owner.Query(t.Context(), `SELECT c.relname::text, c.relrowsecurity AND (c.relforcerowsecurity OR c.relname IN ('webhook_endpoints', 'webhook_deliveries', 'product_events_daily'))
		FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'org_id' AND NOT a.attisdropped
		WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') ORDER BY 1`)
	if err != nil {
		t.Fatal(err)
	}
	var table string
	var locked bool
	if _, err := pgx.ForEachRow(rows, []any{&table, &locked}, func() error {
		if listed := strings.Contains(left, "`"+table+"`"); locked == listed {
			t.Errorf("%s: row security = %v, listed under \"Tables left out\" = %v", table, locked, listed)
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
}
