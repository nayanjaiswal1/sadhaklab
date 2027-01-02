package gitlabaccess

import (
	"context"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
)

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

func TestSync_FollowsMembership(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	var orgID, userID string
	if err := pool.QueryRow(ctx, `INSERT INTO organizations (name, slug) VALUES ('Access', 'gitlab-access') RETURNING id`).Scan(&orgID); err != nil {
		t.Fatalf("seed org: %v", err)
	}
	if err := pool.QueryRow(ctx, `INSERT INTO users (email, name) VALUES ('access@`+testdomain.Domain+`', 'A') RETURNING id`).Scan(&userID); err != nil {
		t.Fatalf("seed user: %v", err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO org_members (org_id, user_id, role, status) VALUES ($1, $2, 'learner', 'active')`, orgID, userID); err != nil {
		t.Fatalf("seed member: %v", err)
	}
	teamID, draftID := seedGitlabTeam(t, pool, orgID, userID, 501), seedGitlabTeam(t, pool, orgID, userID, nil)

	sync := func(want State) {
		t.Helper()
		if err := pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error { return SyncAllTx(ctx, tx, userID, want) }); err != nil {
			t.Fatalf("sync %s: %v", want, err)
		}
	}
	expect := func(step, status string, jobs int) {
		t.Helper()
		var gotStatus string
		var gotJobs int
		if err := pool.QueryRow(ctx,
			`SELECT sync_status, (SELECT count(*) FROM jobs WHERE handler = 'gitlab.sync_members' AND payload ->> 'team_id' = $1::text)
			   FROM project_team_members WHERE team_id = $1::uuid`, teamID).Scan(&gotStatus, &gotJobs); err != nil {
			t.Fatalf("%s: %v", step, err)
		}
		if gotStatus != status || gotJobs != jobs {
			t.Fatalf("%s: status=%s jobs=%d, want %s %d", step, gotStatus, gotJobs, status, jobs)
		}
	}

	sync(Active)
	expect("nothing to restore", "synced", 0)
	sync(Suspended)
	expect("suspended", "suspending", 1)
	sync(Suspended)
	expect("suspended twice", "suspending", 1)
	sync(Active)
	expect("active again", "pending", 2)
	sync(Removed)
	expect("removed", "removing", 3)
	sync(Active)
	expect("a removal is final", "removing", 3)

	var drafts int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM project_team_members WHERE team_id = $1`, draftID).Scan(&drafts); err != nil || drafts != 0 {
		t.Fatalf("roster rows of a team without a repo = %d, %v; want 0", drafts, err)
	}
}
