package tenant_test

import (
	"testing"

	"github.com/jackc/pgx/v5"

	"github.com/mindforge/backend/internal/rewards"
	"github.com/mindforge/backend/internal/session"
	"github.com/mindforge/backend/internal/tenant"
	"github.com/mindforge/backend/internal/testdomain"
)

func TestBuyerSeesOnlyOwnMoneyRowsOfAnotherOrg(t *testing.T) {
	f := setup(t)
	other := scan(t, f.owner, t.Context(), `INSERT INTO users (email, name, email_verified) VALUES ('rls3@`+testdomain.Domain+`', 'R3', true) RETURNING id::text`)
	course := scan(t, f.owner, t.Context(), `INSERT INTO courses (org_id, creator_id, title, slug) VALUES ($1, $2, 'Course', 'rls-buy') RETURNING id::text`, f.orgB, other)
	const buy = `INSERT INTO purchases (org_id, user_id, course_id, amount_cents, currency, provider_ref) VALUES ($1, $2, $3, 100, 'USD', $4)`
	affected(t, f.owner, t.Context(), buy, f.orgB, f.userID, course, "mine")
	affected(t, f.owner, t.Context(), buy, f.orgB, other, course, "theirs")

	me := tenant.WithMember(t.Context(), f.orgA, f.userID)
	if got := scan(t, f.app, me, `SELECT string_agg(provider_ref, ',') FROM purchases`); got != "mine" {
		t.Errorf("purchases visible = %s, want only my own", got)
	}
	if n := affected(t, f.app, me, `UPDATE purchases SET status = 'refunded' WHERE provider_ref = 'theirs'`); n != 0 {
		t.Errorf("changed %d purchases of another buyer in another organization", n)
	}
	refused(t, f.app, me, buy, f.orgB, other, course, "forged")
}

func TestSharedContentIsReadOnlyFromAnotherOrg(t *testing.T) {
	f := setup(t)
	const insert = `INSERT INTO courses (org_id, creator_id, title, slug) VALUES ($1, $2, 'Course', $3)`
	affected(t, f.owner, t.Context(), insert, f.orgB, f.userID, "rls-shared")
	a := tenant.WithMember(t.Context(), f.orgA, f.userID)
	if got := scan(t, f.app, a, `SELECT count(*)::text FROM courses WHERE slug = 'rls-shared'`); got != "1" {
		t.Errorf("A sees %s shared courses, want 1", got)
	}
	for _, sql := range []string{`UPDATE courses SET title = 'x' WHERE slug = 'rls-shared'`, `DELETE FROM courses WHERE slug = 'rls-shared'`} {
		if n := affected(t, f.app, a, sql); n != 0 {
			t.Errorf("%s: touched %d courses of B", sql, n)
		}
	}
	refused(t, f.app, a, insert, f.orgB, f.userID, "rls-forged")
	refused(t, f.app, a, `INSERT INTO org_members (org_id, user_id, role) VALUES ($1, $2, 'owner')`, f.orgB, f.userID)
}

func TestLessonProgressCountsForTheCourseOwner(t *testing.T) {
	f := setup(t)
	a := tenant.WithMember(t.Context(), f.orgA, f.userID)
	affected(t, f.app, a, `SELECT record_product_event($1, 'lesson.started', 'm', 1)`, f.orgB)
	if got := scan(t, f.owner, t.Context(), `SELECT count::text FROM product_events_daily WHERE org_id = $1`, f.orgB); got != "1" {
		t.Errorf("event count = %s, want 1", got)
	}
	if got := scan(t, f.app, a, `SELECT count(*)::text FROM product_events_daily`); got != "0" {
		t.Errorf("A sees %s event rows of B", got)
	}
}

func TestActingOnSomeoneWithRowsInAnotherOrg(t *testing.T) {
	f := setup(t)
	affected(t, f.owner, t.Context(), `INSERT INTO xp_events (user_id, org_id, xp_amount, reason) VALUES ($1, $2, 40, 'quiz_passed')`, f.userID, f.orgB)
	affected(t, f.owner, t.Context(), `INSERT INTO mcp_clients (client_id, client_name, redirect_uris) VALUES ('c', 'C', '{}')`)
	affected(t, f.owner, t.Context(), `INSERT INTO mcp_connections (org_id, user_id, client_id, refresh_token_hash, refresh_token_expires_at) VALUES ($1, $2, 'c', 'h', now() + interval '1 day')`, f.orgB, f.userID)
	admin := tenant.WithMember(t.Context(), f.orgA, "00000000-0000-0000-0000-0000000000aa")

	count, err := rewards.NewRepo(f.app, nil).GetCountForBadgeCheck(admin, f.userID, "quiz_passed")
	if err != nil || count != 1 {
		t.Errorf("badge count = %d, err = %v; want the quiz passed in B to count", count, err)
	}
	err = pgx.BeginFunc(admin, f.app, func(tx pgx.Tx) error { return session.RevokeMCPConnections(admin, tx, f.userID, "") })
	if err != nil {
		t.Fatal(err)
	}
	if got := scan(t, f.owner, t.Context(), `SELECT status FROM mcp_connections`); got != "revoked" {
		t.Errorf("connection in B is %s after revoking all", got)
	}
}
