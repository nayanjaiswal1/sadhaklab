package gitlab

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/mindforge/backend/internal/testdb"
)

func TestDeleteAssignment_DBFailureIsWrappedNotSentinel(t *testing.T) {
	repo := NewRepo(testdb.New(t))
	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	err := repo.DeleteAssignment(ctx, "00000000-0000-0000-0000-000000000000", "00000000-0000-0000-0000-000000000000")
	if err == nil {
		t.Fatal("expected error from cancelled context")
	}
	if errors.Is(err, ErrNotFound) || errors.Is(err, ErrConflict) {
		t.Fatalf("DB failure misreported as sentinel: %v", err)
	}
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("expected wrapped context.Canceled, got: %v", err)
	}
}

func TestMarkTeamProvisionFailed_PersistsStatus(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	repo := NewRepo(pool)
	svc := &Service{repo: repo}

	orgID := seedTeamTestOrg(t, pool)
	instructorID := seedTeamTestUser(t, pool)
	groupID := seedTeamTestGroup(t, pool, orgID, instructorID)
	assignment, err := repo.CreateAssignment(ctx, ProjectAssignment{
		OrgID: orgID, GroupID: &groupID, Title: "Provision Fail Assignment", Slug: "provision-fail-assignment",
		Visibility: VisibilityPrivate, RequiredApprovals: 1, ProtectDefaultBranch: true,
		DefaultBranch: "main", CreatedBy: instructorID,
	})
	if err != nil {
		t.Fatalf("create assignment: %v", err)
	}
	team, err := repo.CreateTeam(ctx, ProjectTeam{OrgID: orgID, AssignmentID: assignment.ID, Name: "Provision Fail Team", Slug: "provision-fail-team", CreatedBy: &instructorID})
	if err != nil {
		t.Fatalf("create team: %v", err)
	}

	svc.markTeamProvisionFailed(ctx, team.ID, errors.New("fork import timed out"))

	got, err := repo.GetTeam(ctx, orgID, team.ID)
	if err != nil {
		t.Fatalf("get team: %v", err)
	}
	if got.ProvisionStatus != ProvisionFailed {
		t.Fatalf("provision status = %q, want %q", got.ProvisionStatus, ProvisionFailed)
	}
	if got.ProvisionError == nil || *got.ProvisionError != "fork import timed out" {
		t.Fatalf("provision error = %v, want cause persisted", got.ProvisionError)
	}
}

func TestDeleteAssignment_ScanFailureIsWrappedNotSentinel(t *testing.T) {
	base := testdb.New(t)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	cfg := base.Config().Copy()
	acquires := 0
	cfg.PrepareConn = func(_ context.Context, _ *pgx.Conn) (bool, error) {
		acquires++
		if acquires == 2 {
			cancel()
		}
		return true, nil
	}
	pool, err := pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		t.Fatalf("new pool: %v", err)
	}
	t.Cleanup(pool.Close)

	err = NewRepo(pool).DeleteAssignment(ctx, "00000000-0000-0000-0000-000000000000", "00000000-0000-0000-0000-000000000000")
	if acquires != 2 {
		t.Fatalf("acquires = %d, want 2 (Exec then Scan)", acquires)
	}
	if err == nil {
		t.Fatal("expected error from failed exists check")
	}
	if errors.Is(err, ErrNotFound) || errors.Is(err, ErrConflict) {
		t.Fatalf("Scan failure misreported as sentinel: %v", err)
	}
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("expected wrapped context.Canceled, got: %v", err)
	}
}

func TestRecordMemberSyncResult_PersistsFailure(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	repo := NewRepo(pool)
	svc := &Service{repo: repo}

	orgID := seedTeamTestOrg(t, pool)
	userID := seedTeamTestUser(t, pool)
	groupID := seedTeamTestGroup(t, pool, orgID, userID)
	assignment, err := repo.CreateAssignment(ctx, ProjectAssignment{
		OrgID: orgID, GroupID: &groupID, Title: "Member Sync Assignment", Slug: "member-sync-assignment",
		Visibility: VisibilityPrivate, RequiredApprovals: 1, ProtectDefaultBranch: true,
		DefaultBranch: "main", CreatedBy: userID,
	})
	if err != nil {
		t.Fatalf("create assignment: %v", err)
	}
	team, err := repo.CreateTeam(ctx, ProjectTeam{OrgID: orgID, AssignmentID: assignment.ID, Name: "Member Sync Team", Slug: "member-sync-team", CreatedBy: &userID})
	if err != nil {
		t.Fatalf("create team: %v", err)
	}
	if _, err := repo.AddTeamMember(ctx, ProjectTeamMember{TeamID: team.ID, UserID: userID, AssignmentID: assignment.ID, Role: "member", GitlabAccessLevel: 30, AddedBy: &userID}); err != nil {
		t.Fatalf("add member: %v", err)
	}

	cause := "gitlab add member: 403"
	svc.recordMemberSyncResult(ctx, team.ID, userID, SyncStatusFailed, &cause)

	got, err := repo.GetTeamMember(ctx, team.ID, userID)
	if err != nil {
		t.Fatalf("get member: %v", err)
	}
	if got.SyncStatus != SyncStatusFailed {
		t.Fatalf("sync status = %q, want %q", got.SyncStatus, SyncStatusFailed)
	}
	if got.SyncError == nil || *got.SyncError != cause {
		t.Fatalf("sync error = %v, want %q", got.SyncError, cause)
	}
}

func TestSyncTeamMembers_FailedRevokeStaysQueued(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	repo := NewRepo(pool)
	svc := &Service{repo: repo}

	orgID, userID := seedTeamTestOrg(t, pool), seedTeamTestUser(t, pool)
	var teamID string
	if err := pool.QueryRow(ctx, `
		WITH a AS (INSERT INTO project_assignments (org_id, title, slug, created_by) VALUES ($1, 'P', 'revoke-p', $2) RETURNING id),
		     t AS (INSERT INTO project_teams (org_id, assignment_id, name, slug, gitlab_project_id) SELECT $1, id, 'T', 't', 505 FROM a RETURNING id, assignment_id)
		INSERT INTO project_team_members (team_id, user_id, assignment_id, gitlab_access_level, sync_status, gitlab_user_id)
		SELECT id, $2, assignment_id, 30, 'removing', 77 FROM t RETURNING team_id`, orgID, userID).Scan(&teamID); err != nil {
		t.Fatalf("seed: %v", err)
	}
	team, err := repo.GetTeam(ctx, orgID, teamID)
	if err != nil {
		t.Fatalf("get team: %v", err)
	}

	status := http.StatusForbidden
	var calls []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls = append(calls, r.Method+" "+r.URL.Path)
		w.WriteHeader(status)
	}))
	defer srv.Close()
	client := &Client{baseURL: srv.URL, http: srv.Client()}

	if err := svc.syncTeamMembers(ctx, client, team); err == nil {
		t.Fatal("a failed revoke must fail the job so it is retried")
	}
	m, err := repo.GetTeamMember(ctx, teamID, userID)
	if err != nil || m.SyncStatus != SyncStatusRemoving || m.SyncError == nil {
		t.Fatalf("after failure = %+v, %v; want removing with an error", m, err)
	}

	status = http.StatusNoContent
	if err := svc.syncTeamMembers(ctx, client, team); err != nil {
		t.Fatalf("retry: %v", err)
	}
	if _, err := repo.GetTeamMember(ctx, teamID, userID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("after the revoke: err=%v, want ErrNotFound", err)
	}
	if len(calls) != 2 || calls[0] != calls[1] || !strings.HasPrefix(calls[0], "DELETE ") || !strings.HasSuffix(calls[0], "/projects/505/members/77") {
		t.Fatalf("gitlab calls = %v, want the same DELETE twice", calls)
	}
}
