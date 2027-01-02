package gitlabaccess

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/mindforge/backend/internal/tenant"
)

type State string

const (
	Removed   State = "removing"
	Suspended State = "suspending"
	Active    State = "pending"
)

func ForStatus(status string) State {
	if status == "active" {
		return Active
	}
	return Suspended
}

const syncSQL = `
	WITH changed AS (
		UPDATE project_team_members m
		   SET sync_status = $3, sync_error = NULL,
		       gitlab_user_id = COALESCE(m.gitlab_user_id, (
		           SELECT c.gitlab_user_id FROM gitlab_connections c WHERE c.org_id = t.org_id AND c.user_id = m.user_id))
		  FROM project_teams t
		 WHERE t.id = m.team_id AND t.org_id = $1 AND m.user_id = $2
		   AND CASE $3
		         WHEN 'removing' THEN m.sync_status <> 'removing'
		         WHEN 'suspending' THEN m.sync_status IN ('pending', 'synced', 'failed')
		         ELSE m.sync_status IN ('suspending', 'suspended') AND EXISTS (
		             SELECT 1 FROM org_members om JOIN users u ON u.id = om.user_id
		              WHERE om.org_id = t.org_id AND om.user_id = m.user_id AND om.status = 'active' AND u.status = 'active')
		       END
		RETURNING m.team_id, t.gitlab_project_id
	)
	INSERT INTO jobs (handler, status, priority, payload, timeout_ms, org_id)
	SELECT 'gitlab.sync_members', 'queued', 3, jsonb_build_object('team_id', team_id), 60000, $1
	  FROM changed WHERE gitlab_project_id IS NOT NULL`

func SyncTx(ctx context.Context, tx pgx.Tx, orgID, userID string, want State) error {
	if want == Removed {
		if _, err := tx.Exec(ctx,
			`DELETE FROM project_team_members m USING project_teams t
			  WHERE t.id = m.team_id AND t.org_id = $1 AND m.user_id = $2 AND t.gitlab_project_id IS NULL`,
			orgID, userID); err != nil {
			return fmt.Errorf("gitlabaccess: leave unprovisioned teams: %w", err)
		}
	}
	if _, err := tx.Exec(ctx, syncSQL, orgID, userID, string(want)); err != nil {
		return fmt.Errorf("gitlabaccess: queue %s: %w", want, err)
	}
	return nil
}

func SyncAllTx(ctx context.Context, tx pgx.Tx, userID string, want State) error {
	return tenant.InAllOrgs(ctx, tx, func() error {
		rows, err := tx.Query(ctx,
			`SELECT DISTINCT t.org_id::text FROM project_team_members m JOIN project_teams t ON t.id = m.team_id WHERE m.user_id = $1`, userID)
		if err != nil {
			return fmt.Errorf("gitlabaccess: list organizations: %w", err)
		}
		orgIDs, err := pgx.CollectRows(rows, pgx.RowTo[string])
		if err != nil {
			return fmt.Errorf("gitlabaccess: list organizations: %w", err)
		}
		for _, orgID := range orgIDs {
			if err := SyncTx(ctx, tx, orgID, userID, want); err != nil {
				return err
			}
		}
		return nil
	})
}
