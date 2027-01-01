package gitlab

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"

	"github.com/mindforge/backend/internal/jobs"
	"github.com/mindforge/backend/internal/notifications"
)

const jobHandoff = "gitlab.handoff"

const handoffTimeoutMS = 180000

func ValidateHandoffRequest(req HandoffRequest) map[string]string {
	fields := map[string]string{}
	if req.UserID == "" {
		fields["user_id"] = "A user_id is required."
	}
	if req.Mode != HandoffModeFork && req.Mode != HandoffModeTransfer {
		fields["mode"] = "mode must be 'fork' or 'transfer'."
	}
	if req.TargetNamespaceID <= 0 {
		fields["target_namespace_id"] = "A target_namespace_id is required."
	}
	return fields
}

func (s *Service) userClientFor(ctx context.Context, orgID, userID string) (*Client, error) {
	inst, err := s.repo.GetDefaultInstallation(ctx, orgID)
	if err != nil {
		return nil, fmt.Errorf("gitlab.userClientFor: %w", err)
	}
	conn, err := s.repo.GetConnection(ctx, orgID, userID)
	if err != nil {
		return nil, fmt.Errorf("gitlab.userClientFor: %w", err)
	}
	token, err := s.vault.Decrypt(conn.AccessTokenEnc)
	if err != nil {
		return nil, fmt.Errorf("gitlab: decrypt connection token: %w", err)
	}
	return NewClient(inst.BaseURL, string(token)), nil
}

func (s *Service) ClientForTeam(ctx context.Context, orgID, teamID string) (*Client, error) {
	team, err := s.repo.GetTeam(ctx, orgID, teamID)
	if err != nil {
		return nil, fmt.Errorf("gitlab: client for team: %w", err)
	}
	return s.clientForTeam(ctx, orgID, team.AssignmentID)
}

func (s *Service) verifyHandoffNamespace(ctx context.Context, orgID, userID string, namespaceID int64) error {
	client, err := s.userClientFor(ctx, orgID, userID)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return fmt.Errorf("%w: the recipient has not connected a GitLab account", ErrConflict)
		}
		return err
	}
	if _, err := client.GetNamespace(ctx, namespaceID); err != nil {
		var apiErr *APIError
		if errors.As(err, &apiErr) && (apiErr.StatusCode == http.StatusNotFound || apiErr.StatusCode == http.StatusForbidden) {
			return fmt.Errorf("%w: target namespace %d is not accessible to the recipient's GitLab account", ErrConflict, namespaceID)
		}
		return err
	}
	return nil
}

func (s *Service) RequestHandoff(ctx context.Context, orgID, teamID string, req HandoffRequest) (*ProjectHandoff, error) {
	if fields := ValidateHandoffRequest(req); len(fields) > 0 {
		return nil, fmt.Errorf("gitlab: request handoff: %w: invalid handoff request: %v", ErrConflict, fields)
	}
	team, err := s.repo.GetTeam(ctx, orgID, teamID)
	if err != nil {
		return nil, fmt.Errorf("gitlab: request handoff: %w", err)
	}
	if team.GitlabProjectID == nil {
		return nil, fmt.Errorf("gitlab: request handoff: %w: team has no provisioned GitLab project", ErrConflict)
	}
	if _, err := s.repo.GetTeamMember(ctx, teamID, req.UserID); err != nil {
		if errors.Is(err, ErrNotFound) {
			return nil, fmt.Errorf("gitlab: request handoff: %w: user is not a member of this team", ErrConflict)
		}
		return nil, fmt.Errorf("gitlab: request handoff: %w", err)
	}

	if err := s.verifyHandoffNamespace(ctx, orgID, req.UserID, req.TargetNamespaceID); err != nil {
		return nil, fmt.Errorf("gitlab: request handoff: %w", err)
	}

	timeout := handoffTimeoutMS
	job, err := jobs.Enqueue(ctx, s.pool, s.jobsRegistry, jobs.EnqueueParams{
		Handler: jobHandoff, Priority: jobs.PriorityHigh, OrgID: &orgID, TimeoutMS: &timeout,
		Payload: HandoffJob{TeamID: teamID, UserID: req.UserID, Mode: req.Mode, TargetNamespaceID: req.TargetNamespaceID},
	})
	if err != nil {
		return nil, fmt.Errorf("gitlab: enqueue handoff: %w", err)
	}
	return &ProjectHandoff{
		ID: job.ID, OrgID: orgID, TeamID: teamID, UserID: req.UserID, Mode: req.Mode, TargetNamespaceID: req.TargetNamespaceID,
		TargetNamespacePath: req.TargetNamespacePath, Status: HandoffStatusPending, RequestedAt: job.CreatedAt,
	}, nil
}

func (s *Service) RunHandoff(ctx context.Context, jobID, orgID string, handoff HandoffJob) error {
	newWebURL, err := s.runHandoffSteps(ctx, orgID, handoff)
	if err != nil {
		return fmt.Errorf("gitlab: run handoff: %w", err)
	}
	s.notifyUser(ctx, orgID, handoff.UserID, notifications.New{
		Type:      "gitlab.handoff_complete",
		Title:     "Your project handoff is complete",
		Body:      strPtr(fmt.Sprintf("Your %s handoff finished. The project is now available at %s.", handoff.Mode, newWebURL)),
		LinkURL:   &newWebURL,
		Priority:  notifications.PriorityNormal,
		DedupeKey: fmt.Sprintf("gitlab.handoff_complete:%s", jobID),
	})
	return nil
}

func (s *Service) runHandoffSteps(ctx context.Context, orgID string, handoff HandoffJob) (string, error) {
	team, err := s.repo.GetTeamByID(ctx, handoff.TeamID)
	if err != nil {
		return "", fmt.Errorf("get team: %w", err)
	}
	if team.GitlabProjectID == nil {
		return "", fmt.Errorf("team has no provisioned GitLab project")
	}
	client, err := s.clientForTeam(ctx, orgID, team.AssignmentID)
	if err != nil {
		return "", fmt.Errorf("resolve installation client: %w", err)
	}

	src, err := client.GetProject(ctx, *team.GitlabProjectID)
	if err != nil {
		return "", fmt.Errorf("get source project: %w", err)
	}
	wasArchived := src.Archived
	if wasArchived {
		if _, err := client.UnarchiveProject(ctx, *team.GitlabProjectID); err != nil {
			return "", fmt.Errorf("unarchive source project: %w", err)
		}
	}

	switch handoff.Mode {
	case HandoffModeTransfer:

		project, err := client.TransferProject(ctx, *team.GitlabProjectID, handoff.TargetNamespaceID)
		if err != nil {
			return "", fmt.Errorf("transfer project: %w", err)
		}

		if err := s.repo.SetTeamForkResult(ctx, team.ID, project.ID, project.PathWithNamespace, project.WebURL); err != nil {
			slog.WarnContext(ctx, "gitlab: handoff: persist transferred team path failed", "team_id", team.ID, "error", err)
		}
		return project.WebURL, nil

	case HandoffModeFork:

		path := team.Slug + "-handoff"
		name := team.Name + " (handoff)"
		fork, err := client.ForkProject(ctx, *team.GitlabProjectID, handoff.TargetNamespaceID, path, name)
		if err != nil {
			return "", fmt.Errorf("fork project: %w", err)
		}
		if err := s.pollImportFinished(ctx, client, fork.ID); err != nil {
			return "", fmt.Errorf("wait for fork import: %w", err)
		}

		if wasArchived {
			if _, err := client.ArchiveProject(ctx, *team.GitlabProjectID); err != nil {
				slog.WarnContext(ctx, "gitlab: handoff: re-archive source failed", "team_id", team.ID, "error", err)
			}
		}
		return fork.WebURL, nil

	default:
		return "", fmt.Errorf("unknown handoff mode %q", handoff.Mode)
	}
}
