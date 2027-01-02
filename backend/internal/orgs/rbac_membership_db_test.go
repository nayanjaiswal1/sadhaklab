package orgs

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mindforge/backend/internal/orgpolicy"
	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
)

func rbacSeedUser(t *testing.T, pool *pgxpool.Pool, local string) string {
	t.Helper()
	var id string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO users (email, name, email_verified) VALUES ($1, $2, true) RETURNING id`, local+"@"+testdomain.Domain, local,
	).Scan(&id); err != nil {
		t.Fatalf("seed user: %v", err)
	}
	return id
}

func rbacRoles(t *testing.T, pool *pgxpool.Pool, orgID, userID string) []string {
	t.Helper()
	rows, err := pool.Query(context.Background(),
		`SELECT r.name FROM user_roles ur JOIN roles r ON r.id = ur.role_id
		 WHERE ur.user_id = $1 AND ur.org_id = $2 ORDER BY r.name`, userID, orgID)
	if err != nil {
		t.Fatalf("list roles: %v", err)
	}
	defer rows.Close()
	names := []string{}
	for rows.Next() {
		var n string
		if err := rows.Scan(&n); err != nil {
			t.Fatalf("scan role: %v", err)
		}
		names = append(names, n)
	}
	return names
}

func assertRBACRoles(t *testing.T, pool *pgxpool.Pool, orgID, userID string, want ...string) {
	t.Helper()
	if want == nil {
		want = []string{}
	}
	if got := rbacRoles(t, pool, orgID, userID); !slices.Equal(got, want) {
		t.Fatalf("roles = %v, want %v", got, want)
	}
}

func memberRowID(t *testing.T, pool *pgxpool.Pool, orgID, userID string) string {
	t.Helper()
	var id string
	if err := pool.QueryRow(context.Background(),
		`SELECT id FROM org_members WHERE org_id = $1 AND user_id = $2`, orgID, userID,
	).Scan(&id); err != nil {
		t.Fatalf("member row: %v", err)
	}
	return id
}

func createJoinToken(t *testing.T, pool *pgxpool.Pool, orgID, inviterID, email, role string) string {
	t.Helper()
	var id string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO org_invites (org_id, email, role, invited_by_user_id, token_hash, expires_at)
		 VALUES ($1, $2, $3, $4, gen_random_uuid()::text, $5) RETURNING id`,
		orgID, email, role, inviterID, time.Now().Add(time.Hour),
	).Scan(&id); err != nil {
		t.Fatalf("seed invite: %v", err)
	}
	token := id + ":" + "abcdef"
	if _, err := pool.Exec(context.Background(),
		`UPDATE org_invites SET token_hash = $2 WHERE id = $1`, id, hashInviteToken(token),
	); err != nil {
		t.Fatalf("set invite hash: %v", err)
	}
	return token
}

func TestMembershipRBAC_CreateJoinUpdateRemove(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()

	owner := rbacSeedUser(t, pool, "rbac-owner")
	org, err := NewOrgService(pool, nil, nil).Create(ctx, owner, CreateOrgRequest{Name: "RBAC Org", Slug: "rbac-org"})
	if err != nil {
		t.Fatalf("create org: %v", err)
	}
	assertRBACRoles(t, pool, org.ID, owner, "org_owner", "tenant_admin")

	invites := NewInviteService(pool, nil)
	learner := rbacSeedUser(t, pool, "rbac-learner")
	if _, err := invites.Join(ctx, JoinOrgRequest{Token: createJoinToken(t, pool, org.ID, owner, "rbac-learner@"+testdomain.Domain, RoleLearner)}, learner); err != nil {
		t.Fatalf("join learner: %v", err)
	}
	assertRBACRoles(t, pool, org.ID, learner, "member")

	suspended := rbacSeedUser(t, pool, "rbac-suspended")
	if _, err := pool.Exec(ctx,
		`INSERT INTO org_members (org_id, user_id, role, status) VALUES ($1, $2, 'admin', 'removed')`, org.ID, suspended,
	); err != nil {
		t.Fatalf("seed removed admin: %v", err)
	}
	if _, err := pool.Exec(ctx,
		`INSERT INTO user_roles (user_id, role_id, org_id) SELECT $1, id, $2 FROM roles WHERE name = 'tenant_admin' AND is_system`,
		suspended, org.ID,
	); err != nil {
		t.Fatalf("seed tenant_admin: %v", err)
	}
	if _, err := invites.Join(ctx, JoinOrgRequest{Token: createJoinToken(t, pool, org.ID, owner, "rbac-suspended@"+testdomain.Domain, RoleLearner)}, suspended); err != nil {
		t.Fatalf("join removed: %v", err)
	}
	assertRBACRoles(t, pool, org.ID, suspended, "member")

	if _, err := pool.Exec(ctx,
		`INSERT INTO user_roles (user_id, role_id, org_id) SELECT $1, id, $2 FROM roles WHERE name = 'viewer' AND is_system`,
		learner, org.ID,
	); err != nil {
		t.Fatalf("grant viewer: %v", err)
	}
	members := NewMemberService(pool, nil)
	learnerRow := memberRowID(t, pool, org.ID, learner)
	instructor := RoleInstructor
	if _, err := members.Update(ctx, org.ID, owner, RoleOwner, learnerRow, UpdateMemberRequest{Role: &instructor}); err != nil {
		t.Fatalf("update to instructor: %v", err)
	}
	assertRBACRoles(t, pool, org.ID, learner, "instructor", "viewer")

	second := rbacSeedUser(t, pool, "rbac-owner2")
	if _, err := pool.Exec(ctx,
		`INSERT INTO org_members (org_id, user_id, role, status) VALUES ($1, $2, 'owner', 'active')`, org.ID, second,
	); err != nil {
		t.Fatalf("seed second owner: %v", err)
	}
	admin := RoleAdmin
	if _, err := members.Update(ctx, org.ID, second, RoleOwner, memberRowID(t, pool, org.ID, owner), UpdateMemberRequest{Role: &admin}); err != nil {
		t.Fatalf("update owner to admin: %v", err)
	}
	assertRBACRoles(t, pool, org.ID, owner, "tenant_admin")

	if err := members.Remove(ctx, org.ID, second, RoleOwner, learnerRow); err != nil {
		t.Fatalf("remove: %v", err)
	}
	assertRBACRoles(t, pool, org.ID, learner)
}

func TestInviteJoin_Hardening(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()

	owner := rbacSeedUser(t, pool, "hard-owner")
	org, err := NewOrgService(pool, nil, nil).Create(ctx, owner, CreateOrgRequest{Name: "Hard Org", Slug: "hard-org"})
	if err != nil {
		t.Fatalf("create org: %v", err)
	}
	invites := NewInviteService(pool, nil)

	suspended := rbacSeedUser(t, pool, "hard-suspended")
	if _, err := pool.Exec(ctx,
		`INSERT INTO org_members (org_id, user_id, role, status) VALUES ($1, $2, 'learner', 'suspended')`, org.ID, suspended); err != nil {
		t.Fatalf("seed suspended: %v", err)
	}
	tok := createJoinToken(t, pool, org.ID, owner, "hard-suspended@"+testdomain.Domain, RoleLearner)
	if _, err := invites.Join(ctx, JoinOrgRequest{Token: tok}, suspended); err == nil || err.Error() != "membership_suspended" {
		t.Fatalf("suspended join: err=%v, want membership_suspended", err)
	}
	var status string
	if err := pool.QueryRow(ctx, `SELECT status FROM org_members WHERE org_id=$1 AND user_id=$2`, org.ID, suspended).Scan(&status); err != nil || status != "suspended" {
		t.Fatalf("status = %q err=%v, want suspended", status, err)
	}

	other := rbacSeedUser(t, pool, "hard-other")
	tok = createJoinToken(t, pool, org.ID, owner, "hard-intended@"+testdomain.Domain, RoleLearner)
	if _, err := invites.Join(ctx, JoinOrgRequest{Token: tok}, other); err == nil || err.Error() != "invite_email_mismatch" {
		t.Fatalf("wrong-account join: err=%v, want invite_email_mismatch", err)
	}

	gone := rbacSeedUser(t, pool, "hard-inviter")
	if _, err := pool.Exec(ctx,
		`INSERT INTO org_members (org_id, user_id, role, status) VALUES ($1, $2, 'admin', 'active')`, org.ID, gone); err != nil {
		t.Fatalf("seed inviter: %v", err)
	}
	invitee := rbacSeedUser(t, pool, "hard-invitee")
	tok = createJoinToken(t, pool, org.ID, gone, "hard-invitee@"+testdomain.Domain, RoleLearner)
	if _, err := pool.Exec(ctx, `UPDATE org_members SET status='removed' WHERE org_id=$1 AND user_id=$2`, org.ID, gone); err != nil {
		t.Fatalf("remove inviter: %v", err)
	}
	if _, err := invites.Join(ctx, JoinOrgRequest{Token: tok}, invitee); err == nil || err.Error() != "invite_inviter_unauthorized" {
		t.Fatalf("removed-inviter join: err=%v, want invite_inviter_unauthorized", err)
	}
}

func TestInvite_AllowedDomains(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()

	owner := rbacSeedUser(t, pool, "dom-owner")
	org, err := NewOrgService(pool, nil, nil).Create(ctx, owner, CreateOrgRequest{Name: "Domain Org", Slug: "domain-org"})
	if err != nil {
		t.Fatalf("create org: %v", err)
	}
	setDomains := func(domains ...string) {
		t.Helper()
		if _, err := pool.Exec(ctx,
			`INSERT INTO org_auth_config (org_id, allowed_domains) VALUES ($1, $2)
			 ON CONFLICT (org_id) DO UPDATE SET allowed_domains = EXCLUDED.allowed_domains`, org.ID, domains); err != nil {
			t.Fatalf("set domains: %v", err)
		}
	}
	invites := NewInviteService(pool, nil)
	guest := rbacSeedUser(t, pool, "dom-guest")
	email := "dom-guest@" + testdomain.Domain
	tok := createJoinToken(t, pool, org.ID, owner, email, RoleLearner)

	setDomains("other.test")
	if _, _, err := invites.Create(ctx, org.ID, owner, RoleOwner, CreateInviteRequest{Email: "new@" + testdomain.Domain, Role: RoleLearner}); !errors.Is(err, orgpolicy.ErrEmailDomain) {
		t.Fatalf("create outside the list: err=%v, want ErrEmailDomain", err)
	}
	if _, err := invites.Join(ctx, JoinOrgRequest{Token: tok}, guest); !errors.Is(err, orgpolicy.ErrEmailDomain) {
		t.Fatalf("join outside the list: err=%v, want ErrEmailDomain", err)
	}

	setDomains(" @" + strings.ToUpper(testdomain.Domain))
	if _, err := invites.Join(ctx, JoinOrgRequest{Token: tok}, guest); err != nil {
		t.Fatalf("refused join must leave the invite usable: %v", err)
	}

	setDomains("other.test")
	again := createJoinToken(t, pool, org.ID, owner, email, RoleLearner)
	if _, err := invites.Join(ctx, JoinOrgRequest{Token: again}, guest); err != nil {
		t.Fatalf("active member must not be blocked: %v", err)
	}
}

func seedGitlabTeam(t *testing.T, pool *pgxpool.Pool, orgID, userID string, projectID any) string {
	t.Helper()
	var teamID string
	if err := pool.QueryRow(context.Background(), `
		WITH a AS (INSERT INTO project_assignments (org_id, title, slug, created_by) VALUES ($1, 'P', gen_random_uuid()::text, $2) RETURNING id),
		     t AS (INSERT INTO project_teams (org_id, assignment_id, name, slug, gitlab_project_id) SELECT $1, id, 'T', 't', $3 FROM a RETURNING id, assignment_id)
		INSERT INTO project_team_members (team_id, user_id, assignment_id, gitlab_access_level, sync_status, gitlab_user_id)
		SELECT id, $2, assignment_id, 30, 'synced', 77 FROM t RETURNING team_id`, orgID, userID, projectID).Scan(&teamID); err != nil {
		t.Fatalf("seed team: %v", err)
	}
	return teamID
}

func TestMemberExit_QueuesGitlabRevoke(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	owner, learner := rbacSeedUser(t, pool, "exit-owner"), rbacSeedUser(t, pool, "exit-learner")
	org, err := NewOrgService(pool, nil, nil).Create(ctx, owner, CreateOrgRequest{Name: "Exit Org", Slug: "exit-org"})
	if err != nil {
		t.Fatalf("create org: %v", err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO org_members (org_id, user_id, role, status) VALUES ($1, $2, 'learner', 'active')`, org.ID, learner); err != nil {
		t.Fatalf("seed member: %v", err)
	}
	teamID := seedGitlabTeam(t, pool, org.ID, learner, 502)
	members := NewMemberService(pool, nil)
	row := memberRowID(t, pool, org.ID, learner)
	expect := func(want string, jobs int) {
		t.Helper()
		var status string
		var queued int
		if err := pool.QueryRow(ctx,
			`SELECT sync_status, (SELECT count(*) FROM jobs WHERE handler = 'gitlab.sync_members' AND payload ->> 'team_id' = $1::text)
			   FROM project_team_members WHERE team_id = $1::uuid`, teamID).Scan(&status, &queued); err != nil {
			t.Fatalf("read roster: %v", err)
		}
		if status != want || queued != jobs {
			t.Fatalf("roster status=%s jobs=%d, want %s %d", status, queued, want, jobs)
		}
	}

	for i, step := range []struct{ member, roster string }{{MemberSuspended, "suspending"}, {MemberActive, "pending"}} {
		if _, err := members.Update(ctx, org.ID, owner, RoleOwner, row, UpdateMemberRequest{Status: &step.member}); err != nil {
			t.Fatalf("set %s: %v", step.member, err)
		}
		expect(step.roster, i+1)
	}
	if err := members.Remove(ctx, org.ID, owner, RoleOwner, row); err != nil {
		t.Fatalf("remove: %v", err)
	}
	expect("removing", 3)
}
