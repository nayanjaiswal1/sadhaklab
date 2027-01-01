package orgreports

import (
	"testing"
	"time"
)

func TestOverview_TenantScopedAndQuietLearners(t *testing.T) {
	f, ctx := seed(t)
	exec := func(q string, args ...any) {
		t.Helper()
		if _, err := f.svc.pool.Exec(ctx, q, args...); err != nil {
			t.Fatal(err)
		}
	}
	now := time.Now().UTC()
	exec(`UPDATE org_members SET joined_at = $1`, now.AddDate(0, 0, -40))
	exec(`UPDATE users SET last_active_at = $2 WHERE id = $1`, f.l1, now)
	exec(`INSERT INTO user_active_days (org_id, user_id, day) VALUES ($1, $2, $3), ($1, $2, $4)`,
		f.org, f.l1, now.AddDate(0, 0, -1), now)
	exec(`INSERT INTO user_active_days (org_id, user_id, day) SELECT org_id, user_id, $2 FROM org_members WHERE org_id = $1`, f.otherOrg, now)

	o, err := f.svc.Overview(ctx, f.org, now, 30)
	if err != nil {
		t.Fatal(err)
	}
	if len(o.Days) != 30 || o.Current.Members != 3 || o.Current.Active != 1 || o.Days[29].ActiveLearners != 1 {
		t.Fatalf("days %d, current %+v", len(o.Days), o.Current)
	}
	if o.QuietTotal != 1 || len(o.Quiet) != 1 || o.Quiet[0].UserID != f.l2 {
		t.Fatalf("quiet must be only the never-seen learner of this org: %d %+v", o.QuietTotal, o.Quiet)
	}
}
