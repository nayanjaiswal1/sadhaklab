package workspace

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/mindforge/backend/internal/testdb"
	"github.com/mindforge/backend/internal/testdomain"
)

func TestDeliveryMetricsFromEventLog(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	repo := NewRepo(pool)
	t0 := time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC)
	from, to := t0.Add(-24*time.Hour), t0.Add(48*time.Hour)

	one := func(dst *string, sql string, args ...any) {
		t.Helper()
		if err := pool.QueryRow(ctx, sql, args...).Scan(dst); err != nil {
			t.Fatalf("seed (%s): %v", sql, err)
		}
	}
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := pool.Exec(ctx, sql, args...); err != nil {
			t.Fatalf("seed (%s): %v", sql, err)
		}
	}
	var orgID, userID, projectID, trackA, trackB string
	one(&orgID, `INSERT INTO organizations (slug, name) VALUES ('metrics-org', 'Metrics') RETURNING id`)
	one(&userID, `INSERT INTO users (email, name) VALUES ('metrics@`+testdomain.Domain+`', 'M') RETURNING id`)
	one(&projectID, `INSERT INTO workspace_projects (org_id, title, requirement, team_size_min, team_size_max, key_prefix, project_status, share_token, created_by)
		VALUES ($1, 'Metrics', repeat('r', 60), 2, 5, 'MET', 'active', 'metrics-token-aaaaaaaaaaaaaaaa', $2) RETURNING id`, orgID, userID)
	one(&trackA, `INSERT INTO project_tracks (project_id, name) VALUES ($1, 'A') RETURNING id`, projectID)
	one(&trackB, `INSERT INTO project_tracks (project_id, name) VALUES ($1, 'B') RETURNING id`, projectID)

	keyNum := 0
	item := func(typ, status string, track, feature *string) string {
		t.Helper()
		keyNum++
		var id string
		one(&id, `INSERT INTO work_items (project_id, key_num, type, title, status, track_id, feature_id, created_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
			projectID, keyNum, typ, fmt.Sprintf("%s %d", typ, keyNum), status, track, feature, t0)
		return id
	}
	event := func(itemID, kind, toValue string, at time.Duration) {
		t.Helper()
		exec(`INSERT INTO work_item_events (project_id, item_id, kind, to_value, created_at) VALUES ($1, $2, $3, $4, $5)`,
			projectID, itemID, kind, toValue, t0.Add(at))
	}

	task := item("task", "done", &trackA, nil)
	event(task, "status", "in_progress", 0)
	event(task, "status", "in_review", 2*time.Hour)
	event(task, "status", "in_progress", 3*time.Hour)
	event(task, "status", "done", 5*time.Hour)
	exec(`INSERT INTO work_item_reviews (project_id, item_id, target, verdict) VALUES ($1, $2, 'code', 'commented'), ($1, $2, 'code', 'approved')`, projectID, task)

	feature := item("feature", "in_progress", &trackA, nil)
	event(feature, "doc", DocInReview, time.Hour)
	event(feature, "doc", DocChangesRequested, 2*time.Hour)
	event(feature, "doc", DocInReview, 3*time.Hour)
	event(feature, "doc", DocApproved, 4*time.Hour)
	item("bug", "todo", &trackA, &feature)
	item("task", "todo", &trackA, &feature)

	blocked := item("task", "todo", &trackA, nil)
	blocker := item("task", "in_progress", &trackB, nil)
	exec(`INSERT INTO work_item_links (project_id, from_id, to_id, kind) VALUES ($1, $2, $3, 'blocks')`, projectID, blocker, blocked)

	cycles, err := repo.CycleTimeSamples(ctx, pool, projectID, from, to)
	if err != nil || len(cycles) != 1 || cycles[0].Hours != 5 || cycles[0].TrackID == nil || *cycles[0].TrackID != trackA {
		t.Fatalf("cycle samples = %+v, %v; want one 5h sample on track A", cycles, err)
	}
	stages, err := repo.StageHours(ctx, pool, projectID, from, to)
	if err != nil || fmt.Sprint(stages[ItemInProgress]) != "[2 2]" || fmt.Sprint(stages[ItemInReview]) != "[1]" {
		t.Fatalf("stage hours = %v, %v; want in_progress [2 2], in_review [1]", stages, err)
	}
	hours, rounds, err := repo.DocTurnaround(ctx, pool, projectID, from, to)
	if err != nil || fmt.Sprint(hours) != "[4]" || fmt.Sprint(rounds) != "[2]" {
		t.Fatalf("doc turnaround = %v rounds %v, %v; want [4] hours over [2] rounds", hours, rounds, err)
	}
	density, err := repo.BugDensity(ctx, pool, projectID)
	if err != nil || len(density) != 1 || density[0].Feature.ID != feature || density[0].Bugs != 1 || density[0].Tasks != 1 {
		t.Fatalf("bug density = %+v, %v; want the feature with 1 bug over 1 task", density, err)
	}
	mrRounds, err := repo.MRReviewRounds(ctx, pool, projectID, from, t0.Add(time.Hour*24*365))
	if err != nil || fmt.Sprint(mrRounds) != "[2]" {
		t.Fatalf("mr review rounds = %v, %v; want [2]", mrRounds, err)
	}
	tracks, err := repo.TrackMetricsRows(ctx, pool, projectID, t0)
	if err != nil || len(tracks) != 2 {
		t.Fatalf("tracks = %+v, %v", tracks, err)
	}
	for _, tm := range tracks {
		want := 0
		if tm.TrackID == trackA {
			want = 1
		}
		if tm.CrossTrackBlockers != want {
			t.Errorf("track %s cross-track blockers = %d, want %d", tm.Name, tm.CrossTrackBlockers, want)
		}
	}
}

func TestScheduleOverrunPct(t *testing.T) {
	created := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	target := created.AddDate(0, 0, 30)
	cases := []struct {
		projected time.Time
		want      float64
	}{
		{target.AddDate(0, 0, -2), 0},
		{target.AddDate(0, 0, 6), 20},
		{target.AddDate(0, 0, 30), 100},
	}
	for _, c := range cases {
		if got := scheduleOverrunPct(created, target, c.projected); got != c.want {
			t.Errorf("scheduleOverrunPct(projected %s) = %v, want %v", c.projected.Format("2006-01-02"), got, c.want)
		}
	}
	if got := scheduleOverrunPct(target, target, target.AddDate(0, 0, 1)); got != 100 {
		t.Errorf("release created at its target: got %v, want 100", got)
	}
}

func TestPersonMetricsRowsDoNotMultiply(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	var projectID, userID string
	if err := pool.QueryRow(ctx,
		`WITH o AS (INSERT INTO organizations (slug, name) VALUES ('people-org', 'People') RETURNING id),
		      u AS (INSERT INTO users (email, name) VALUES ('people@`+testdomain.Domain+`', 'P') RETURNING id)
		 INSERT INTO workspace_projects (org_id, title, requirement, team_size_min, team_size_max, key_prefix, project_status, share_token, created_by)
		 SELECT o.id, 'People', repeat('r', 60), 2, 5, 'PPL', 'active', 'people-token-aaaaaaaaaaaaaaaaa', u.id FROM o, u RETURNING id, created_by`).Scan(&projectID, &userID); err != nil {
		t.Fatalf("seed project: %v", err)
	}
	for _, sql := range []string{
		`INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, 'member')`,
		`INSERT INTO work_items (project_id, key_num, type, title, status, created_by)
		 SELECT $1, n, 'task', 'T', CASE WHEN n = 1 THEN 'done' ELSE 'in_progress' END, $2 FROM generate_series(1, 3) n`,
		`INSERT INTO work_item_assignees (item_id, user_id, role) SELECT id, $2, 'owner' FROM work_items WHERE project_id = $1`,
		`INSERT INTO work_item_reviews (project_id, item_id, reviewer_id, target, verdict)
		 SELECT $1, id, $2, 'code', 'approved' FROM work_items WHERE project_id = $1`,
		`WITH s AS (INSERT INTO onboarding_steps (project_id, title, position) VALUES ($1, 'a', 0), ($1, 'b', 1) RETURNING id, position)
		 INSERT INTO onboarding_progress (step_id, user_id) SELECT id, $2 FROM s WHERE position = 0`,
	} {
		if _, err := pool.Exec(ctx, sql, projectID, userID); err != nil {
			t.Fatalf("seed (%s): %v", sql, err)
		}
	}
	for _, only := range []string{"", userID} {
		people, err := NewRepo(pool).PersonMetricsRows(ctx, pool, projectID, only, 3, time.Now())
		if err != nil || len(people) != 1 {
			t.Fatalf("only %q: %+v, %v; want one person", only, people, err)
		}
		if p := people[0]; p.WIP != 2 || p.CompletedOwned != 1 || p.ReviewsDone != 3 || p.TestsDone != 0 {
			t.Errorf("only %q: wip=%d done=%d reviews=%d tests=%d, want 2 1 3 0", only, p.WIP, p.CompletedOwned, p.ReviewsDone, p.TestsDone)
		}
	}
}

func TestProjectBatchWrites(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	repo := NewRepo(pool)
	var orgID, userID, projectID, sprintID string
	if err := pool.QueryRow(ctx,
		`WITH o AS (INSERT INTO organizations (slug, name) VALUES ('batch-org', 'B') RETURNING id),
		      u AS (INSERT INTO users (email, name) VALUES ('batch@`+testdomain.Domain+`', 'B') RETURNING id)
		 INSERT INTO workspace_projects (org_id, title, requirement, team_size_min, team_size_max, key_prefix, project_status, share_token, created_by)
		 SELECT o.id, 'Batch', repeat('r', 60), 2, 5, 'BAT', 'active', 'batch-token-aaaaaaaaaaaaaaaaaa', u.id FROM o, u RETURNING org_id, created_by, id`).Scan(&orgID, &userID, &projectID); err != nil {
		t.Fatalf("seed project: %v", err)
	}
	if err := pool.QueryRow(ctx, `INSERT INTO sprints (project_id, name, starts_on, ends_on) VALUES ($1, 'S1', '2026-01-01', '2026-01-14') RETURNING id`, projectID).Scan(&sprintID); err != nil {
		t.Fatalf("seed sprint: %v", err)
	}
	var ids []string
	rows, err := pool.Query(ctx,
		`INSERT INTO work_items (project_id, key_num, type, title, sprint_id) SELECT $1, n, 'task', 'T', $2 FROM generate_series(1, 3) n RETURNING id::text`, projectID, sprintID)
	if err != nil {
		t.Fatalf("seed items: %v", err)
	}
	if ids, err = pgx.CollectRows(rows, pgx.RowTo[string]); err != nil {
		t.Fatalf("seed items: %v", err)
	}

	if err := repo.InTx(ctx, func(tx pgx.Tx) error {
		return repo.moveSprintItems(ctx, tx, projectID, sprintID, nil, ids[:2], userID)
	}); err != nil {
		t.Fatalf("moveSprintItems: %v", err)
	}
	var left, events int
	if err := pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM work_items WHERE sprint_id = $2),
		(SELECT count(*) FROM work_item_events WHERE project_id = $1 AND kind = 'sprint' AND from_value = $2::text AND to_value IS NULL)`, projectID, sprintID).Scan(&left, &events); err != nil {
		t.Fatal(err)
	}
	if left != 1 || events != 2 {
		t.Errorf("after the move: %d items left, %d events; want 1 and 2", left, events)
	}

	if _, err := pool.Exec(ctx, `INSERT INTO project_members (project_id, user_id, role, joined_at) VALUES ($1, $2, 'member', '2026-01-01')`, projectID, userID); err != nil {
		t.Fatalf("seed member: %v", err)
	}
	if err := repo.requireActiveMembers(ctx, pool, projectID, []string{userID}); err != nil {
		t.Errorf("active member refused: %v", err)
	}
	if err := repo.requireActiveMembers(ctx, pool, projectID, []string{userID, orgID}); !errors.Is(err, ErrNotFound) {
		t.Errorf("stranger: %v, want ErrNotFound", err)
	}
	if idle, err := repo.ListInactiveMembers(ctx, pool, projectID, time.Now()); err != nil || len(idle) != 1 || idle[0].Person.Name != "B" {
		t.Errorf("inactive members = %+v, %v", idle, err)
	}

	blockers := "waiting on BAT-2, OTH-1 and BAT-99"
	standups := []Standup{{Blockers: &blockers}, {}}
	(&Service{repo: repo, pool: pool}).fillBlockerKeys(ctx, projectID, "BAT", standups)
	if refs := standups[0].BlockerKeys; len(refs) != 1 || refs[0].Key != "BAT-2" {
		t.Errorf("blocker refs = %+v, want BAT-2 only", refs)
	}
}
