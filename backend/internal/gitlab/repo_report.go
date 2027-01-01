package gitlab

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

const originalityReportColumns = `
	id, org_id, assignment_id, status, teams_scanned, files_scanned, error,
	requested_by, requested_at, completed_at`

func scanOriginalityReport(row pgx.Row) (*ProjectOriginalityReport, error) {
	var rpt ProjectOriginalityReport
	err := row.Scan(&rpt.ID, &rpt.OrgID, &rpt.AssignmentID, &rpt.Status, &rpt.TeamsScanned, &rpt.FilesScanned,
		&rpt.Error, &rpt.RequestedBy, &rpt.RequestedAt, &rpt.CompletedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("gitlab: scan originality report: %w", err)
	}
	return &rpt, nil
}

func (r *Repo) CreateOriginalityReport(ctx context.Context, orgID, assignmentID, requestedBy string) (*ProjectOriginalityReport, error) {
	row := r.pool.QueryRow(ctx,
		`INSERT INTO project_originality_reports (org_id, assignment_id, requested_by)
		 VALUES ($1, $2, $3)
		 RETURNING `+originalityReportColumns,
		orgID, assignmentID, requestedBy,
	)
	report, err := scanOriginalityReport(row)
	if err != nil {
		return nil, fmt.Errorf("gitlab: create originality report: %w", err)
	}
	return report, nil
}

func (r *Repo) GetOriginalityReportByID(ctx context.Context, id string) (*ProjectOriginalityReport, error) {
	row := r.pool.QueryRow(ctx, `SELECT `+originalityReportColumns+` FROM project_originality_reports WHERE id = $1`, id)
	return scanOriginalityReport(row)
}

func (r *Repo) ListOriginalityReports(ctx context.Context, assignmentID string) ([]ProjectOriginalityReport, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT `+originalityReportColumns+` FROM project_originality_reports WHERE assignment_id = $1 ORDER BY requested_at DESC`,
		assignmentID,
	)
	if err != nil {
		return nil, fmt.Errorf("gitlab: list originality reports: %w", err)
	}
	defer rows.Close()

	out := []ProjectOriginalityReport{}
	for rows.Next() {
		rpt, err := scanOriginalityReport(rows)
		if err != nil {
			return nil, fmt.Errorf("gitlab.ListOriginalityReports: %w", err)
		}
		out = append(out, *rpt)
	}
	return out, rows.Err()
}

func (r *Repo) SetOriginalityReportStatus(ctx context.Context, id, status string, errMsg *string) error {
	_, err := r.pool.Exec(ctx, `UPDATE project_originality_reports SET status = $2, error = $3 WHERE id = $1`, id, status, errMsg)
	if err != nil {
		return fmt.Errorf("gitlab: set originality report status: %w", err)
	}
	return nil
}

func (r *Repo) CompleteOriginalityReport(ctx context.Context, id string, teamsScanned, filesScanned int) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE project_originality_reports
		 SET status = 'complete', teams_scanned = $2, files_scanned = $3, error = NULL, completed_at = now()
		 WHERE id = $1`,
		id, teamsScanned, filesScanned,
	)
	if err != nil {
		return fmt.Errorf("gitlab: complete originality report: %w", err)
	}
	return nil
}

func (r *Repo) DeleteOriginalityMatches(ctx context.Context, reportID string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM project_originality_matches WHERE report_id = $1`, reportID)
	if err != nil {
		return fmt.Errorf("gitlab: delete originality matches: %w", err)
	}
	return nil
}

func (r *Repo) InsertOriginalityMatches(ctx context.Context, matches []ProjectOriginalityMatch) error {
	batch := &pgx.Batch{}
	for _, m := range matches {
		batch.Queue(
			`INSERT INTO project_originality_matches
			(report_id, team_a_id, team_b_id, file_path_a, file_path_b, similarity, matched_lines, sample)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
			m.ReportID, m.TeamAID, m.TeamBID, m.FilePathA, m.FilePathB, m.Similarity, m.MatchedLines, m.Sample,
		)
	}
	if err := r.pool.SendBatch(ctx, batch).Close(); err != nil {
		return fmt.Errorf("gitlab: insert originality matches: %w", err)
	}
	return nil
}

func (r *Repo) ListOriginalityMatches(ctx context.Context, reportIDs []string) (map[string][]ProjectOriginalityMatch, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT id, report_id, team_a_id, team_b_id, file_path_a, file_path_b, similarity, matched_lines, sample
		 FROM project_originality_matches WHERE report_id = ANY($1::uuid[]) ORDER BY similarity DESC`,
		reportIDs,
	)
	if err != nil {
		return nil, fmt.Errorf("gitlab: list originality matches: %w", err)
	}
	defer rows.Close()

	out := make(map[string][]ProjectOriginalityMatch, len(reportIDs))
	for rows.Next() {
		var m ProjectOriginalityMatch
		if err := rows.Scan(&m.ID, &m.ReportID, &m.TeamAID, &m.TeamBID, &m.FilePathA, &m.FilePathB, &m.Similarity, &m.MatchedLines, &m.Sample); err != nil {
			return nil, fmt.Errorf("gitlab: scan originality match: %w", err)
		}
		out[m.ReportID] = append(out[m.ReportID], m)
	}
	return out, rows.Err()
}
