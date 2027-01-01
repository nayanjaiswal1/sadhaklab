package orgreports

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	quietDays = 14
	quietMax  = 5
)

type OverviewDay struct {
	Day            time.Time `json:"day"`
	ActiveLearners int       `json:"active_learners"`
}

type OverviewTotals struct {
	Members int `json:"members"`
	Active  int `json:"active"`
}

type QuietLearner struct {
	UserID       string     `json:"user_id"`
	Name         string     `json:"name"`
	Email        string     `json:"email"`
	LastActiveAt *time.Time `json:"last_active_at"`
}

type Overview struct {
	Days       []OverviewDay  `json:"days"`
	Current    OverviewTotals `json:"current"`
	Previous   OverviewTotals `json:"previous"`
	Quiet      []QuietLearner `json:"quiet"`
	QuietTotal int            `json:"quiet_total"`
}

func (s *Service) Overview(ctx context.Context, orgID string, end time.Time, days int) (Overview, error) {
	last := end.UTC().Truncate(24 * time.Hour)
	from := last.AddDate(0, 0, 1-days)
	var o Overview

	rows, err := s.pool.Query(ctx, `
		SELECT d::date,
		       (SELECT count(*) FROM user_active_days a WHERE a.org_id = $1 AND a.day = d::date)::int
		FROM generate_series($2::date, $3::date, interval '1 day') d ORDER BY d`, orgID, from, last)
	if err != nil {
		return Overview{}, fmt.Errorf("orgreports: overview days: %w", err)
	}
	if o.Days, err = pgx.CollectRows(rows, pgx.RowToStructByPos[OverviewDay]); err != nil {
		return Overview{}, fmt.Errorf("orgreports: overview day rows: %w", err)
	}

	if err := s.pool.QueryRow(ctx, `
		SELECT
		  (SELECT count(*) FROM org_members WHERE org_id = $1 AND status = 'active'),
		  (SELECT count(DISTINCT user_id) FROM user_active_days WHERE org_id = $1 AND day BETWEEN $2::date AND $3::date),
		  (SELECT count(*) FROM org_members WHERE org_id = $1 AND status = 'active' AND joined_at < $2::date::timestamp AT TIME ZONE 'UTC'),
		  (SELECT count(DISTINCT user_id) FROM user_active_days WHERE org_id = $1 AND day >= $2::date - $4::int AND day < $2::date)`,
		orgID, from, last, days,
	).Scan(&o.Current.Members, &o.Current.Active, &o.Previous.Members, &o.Previous.Active); err != nil {
		return Overview{}, fmt.Errorf("orgreports: overview totals: %w", err)
	}

	rows, err = s.pool.Query(ctx, `
		SELECT u.id::text, u.name, u.email, u.last_active_at, (count(*) OVER ())::int
		FROM org_members om JOIN users u ON u.id = om.user_id
		WHERE om.org_id = $1 AND om.status = 'active' AND om.role = 'learner'
		  AND (u.last_active_at IS NULL OR u.last_active_at < $2)
		  AND om.joined_at < $2
		ORDER BY u.last_active_at ASC NULLS FIRST, lower(u.name), u.id
		LIMIT $3`, orgID, end.AddDate(0, 0, -quietDays), quietMax)
	if err != nil {
		return Overview{}, fmt.Errorf("orgreports: quiet learners: %w", err)
	}
	o.Quiet, err = pgx.CollectRows(rows, func(r pgx.CollectableRow) (QuietLearner, error) {
		var q QuietLearner
		err := r.Scan(&q.UserID, &q.Name, &q.Email, &q.LastActiveAt, &o.QuietTotal)
		return q, err
	})
	if err != nil {
		return Overview{}, fmt.Errorf("orgreports: quiet learner rows: %w", err)
	}
	return o, nil
}
