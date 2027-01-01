package paths

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/mindforge/backend/internal/topics"
	"github.com/mindforge/backend/internal/usertz"
)

const weekDays = 7

type WeekNote struct {
	Title string `json:"title"`
	Notes string `json:"notes"`
}

type WeekSummary struct {
	PathTitle   string     `json:"path_title"`
	DaysActive  int        `json:"days_active"`
	Notes       []WeekNote `json:"notes"`
	PausedDays  int        `json:"paused_days"`
	MostSlipped string     `json:"most_slipped,omitempty"`
}

func (r *Repo) WeekSummaries(ctx context.Context, orgID, userID string, now time.Time) ([]WeekSummary, error) {
	loc, err := usertz.Location(ctx, r.pool, userID)
	if err != nil {
		return nil, fmt.Errorf("paths: week summary: %w", err)
	}
	plans, err := TodayAndOverdue(ctx, r.pool, orgID, userID, now)
	if err != nil {
		return nil, err
	}
	from := time.Date(now.In(loc).Year(), now.In(loc).Month(), now.In(loc).Day(), 0, 0, 0, 0, loc).AddDate(0, 0, 1-weekDays)
	today := dateOf(now.In(loc))
	ids := make([]string, len(plans))
	out := make([]WeekSummary, len(plans))
	at := make(map[string]int, len(plans))
	days := make([]map[string]bool, len(plans))
	for i, p := range plans {
		ids[i], at[p.PathID], days[i] = p.PathID, i, map[string]bool{}
		out[i] = WeekSummary{PathTitle: p.PathTitle, Notes: []WeekNote{}}
		if len(p.CarriedOver) > 0 {
			out[i].MostSlipped = p.CarriedOver[0].Title
		}
	}
	batch := &pgx.Batch{}
	batch.Queue(
		`SELECT si.path_id::text, ut.solved_at, si.title, COALESCE(`+topics.PathNoteSQL("ut.user_id", "ut.topic_key")+`, '')
			   FROM user_topics ut
			   JOIN path_items si ON si.topic_key = ut.topic_key AND si.path_id = ANY($2::uuid[])
			  WHERE ut.user_id = $1 AND `+doneSQL+` AND ut.solved_at >= $3
			  ORDER BY ut.solved_at`, userID, ids, from).Query(func(rows pgx.Rows) error {
		var pathID, title, notes string
		var solved time.Time
		_, err := pgx.ForEachRow(rows, []any{&pathID, &solved, &title, &notes}, func() error {
			i := at[pathID]
			days[i][solved.In(loc).Format(time.DateOnly)] = true
			if txt := strings.TrimSpace(notes); txt != "" {
				out[i].Notes = append(out[i].Notes, WeekNote{Title: title, Notes: txt})
			}
			return nil
		})
		return err
	})
	batch.Queue(
		`SELECT path_id::text, COALESCE(SUM(GREATEST(0, LEAST(resumed_on, $4::date + 1) - GREATEST(paused_on, $3::date))), 0)::int
			   FROM path_pauses WHERE user_id = $1 AND path_id = ANY($2::uuid[]) GROUP BY path_id`,
		userID, ids, from.Format(time.DateOnly), today.Format(time.DateOnly)).Query(func(rows pgx.Rows) error {
		var pathID string
		var paused int
		_, err := pgx.ForEachRow(rows, []any{&pathID, &paused}, func() error {
			out[at[pathID]].PausedDays = paused
			return nil
		})
		return err
	})
	if err := r.pool.SendBatch(ctx, batch).Close(); err != nil {
		return nil, fmt.Errorf("paths: week summary: %w", err)
	}
	for i, p := range plans {
		out[i].DaysActive = len(days[i])
		if p.Paused && p.PausedSince != nil {
			if since, err := time.Parse(time.DateOnly, *p.PausedSince); err == nil {
				if f := dateOf(from); since.Before(f) {
					since = f
				}
				out[i].PausedDays += int(today.Sub(since).Hours()/24) + 1
			}
		}
	}
	return out, nil
}
