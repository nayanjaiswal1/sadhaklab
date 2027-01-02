package gitlab

import (
	"context"
	"errors"
	"fmt"
	"log/slog"

	"github.com/mindforge/backend/internal/jobs"
)

const syncMembersTimeoutMS = 60000

func (s *Service) recordMemberSyncResult(ctx context.Context, teamID, userID, status string, syncErr *string) {
	if err := s.repo.UpdateMemberSyncResult(ctx, teamID, userID, status, syncErr); err != nil {
		slog.ErrorContext(ctx, "gitlab: record member sync result failed", "team_id", teamID, "user_id", userID, "status", status, "error", err)
	}
}

const teamActivityLimit = 20

func (s *Service) GetTeamActivity(ctx context.Context, orgID, teamID string) (*TeamActivityView, error) {
	if _, err := s.repo.GetTeam(ctx, orgID, teamID); err != nil {
		return nil, fmt.Errorf("gitlab.GetTeamActivity: %w", err)
	}
	commits, err := s.repo.ListRecentCommits(ctx, teamID, teamActivityLimit)
	if err != nil {
		return nil, fmt.Errorf("gitlab.GetTeamActivity: %w", err)
	}
	mergeRequests, err := s.repo.ListRecentMergeRequests(ctx, teamID, teamActivityLimit)
	if err != nil {
		return nil, fmt.Errorf("gitlab.GetTeamActivity: %w", err)
	}
	pipeline, err := s.repo.GetLatestPipeline(ctx, teamID)
	if err != nil {
		return nil, fmt.Errorf("gitlab.GetTeamActivity: %w", err)
	}
	return &TeamActivityView{Commits: commits, MergeRequests: mergeRequests, Pipeline: pipeline}, nil
}

func (s *Service) AddTeamMember(ctx context.Context, orgID, teamID, userID, role string, accessLevel int, addedBy string) (*ProjectTeamMember, error) {
	team, err := s.repo.GetTeam(ctx, orgID, teamID)
	if err != nil {
		return nil, fmt.Errorf("gitlab.AddTeamMember: %w", err)
	}
	groupID, err := s.repo.projectGroup(ctx, paramTeam, teamID, orgID)
	if err != nil {
		return nil, fmt.Errorf("gitlab.AddTeamMember: %w", err)
	}

	if groupID != nil && role != MemberRoleLead {
		if err := requireGroupStudents(ctx, s.pool, *groupID, []string{userID}); err != nil {
			return nil, fmt.Errorf("gitlab.AddTeamMember: %w", err)
		}
	}
	added := addedBy
	member, err := s.repo.AddTeamMember(ctx, ProjectTeamMember{
		TeamID:            teamID,
		UserID:            userID,
		AssignmentID:      team.AssignmentID,
		Role:              role,
		GitlabAccessLevel: accessLevel,
		AddedBy:           &added,
	})
	if err != nil {
		return nil, fmt.Errorf("gitlab.AddTeamMember: %w", err)
	}
	if team.GitlabProjectID != nil {
		if err := s.enqueueSyncMembers(ctx, orgID, teamID); err != nil {
			slog.ErrorContext(ctx, "gitlab: enqueue sync_members on member add failed", "team_id", teamID, "error", err)
		}
	}
	return member, nil
}

func (s *Service) RemoveTeamMember(ctx context.Context, orgID, teamID, userID string) error {
	team, err := s.repo.GetTeam(ctx, orgID, teamID)
	if err != nil {
		return fmt.Errorf("gitlab.RemoveTeamMember: %w", err)
	}
	if team.GitlabProjectID == nil {
		return s.repo.DeleteTeamMember(ctx, teamID, userID)
	}
	if err := s.repo.MarkMemberRemoving(ctx, teamID, userID); err != nil {
		return fmt.Errorf("gitlab.RemoveTeamMember: %w", err)
	}
	return s.enqueueSyncMembers(ctx, orgID, teamID)
}

func (s *Service) RequestSync(ctx context.Context, orgID, teamID string) error {
	team, err := s.repo.GetTeam(ctx, orgID, teamID)
	if err != nil {
		return fmt.Errorf("gitlab.RequestSync: %w", err)
	}
	if team.GitlabProjectID == nil {
		return ErrConflict
	}
	return s.enqueueSyncMembers(ctx, orgID, teamID)
}

func (s *Service) enqueueSyncMembers(ctx context.Context, orgID, teamID string) error {
	timeout := syncMembersTimeoutMS
	_, err := jobs.Enqueue(ctx, s.pool, s.jobsRegistry, jobs.EnqueueParams{
		Handler:   jobSyncMembers,
		Priority:  jobs.PriorityNormal,
		Payload:   map[string]string{"team_id": teamID},
		OrgID:     &orgID,
		TimeoutMS: &timeout,
	})
	if err != nil && !errors.Is(err, jobs.ErrDuplicateKey) {
		return fmt.Errorf("gitlab: enqueue sync_members: %w", err)
	}
	return nil
}

func (s *Service) SyncTeamMembers(ctx context.Context, teamID string) error {
	team, err := s.repo.GetTeamByID(ctx, teamID)
	if err != nil {
		return fmt.Errorf("gitlab: sync members: get team: %w", err)
	}
	if team.GitlabProjectID == nil {
		return nil
	}
	client, err := s.clientForTeam(ctx, team.OrgID, team.AssignmentID)
	if err != nil {
		return fmt.Errorf("gitlab: sync members: resolve client: %w", err)
	}

	return s.syncTeamMembers(ctx, client, team)
}

func (s *Service) syncTeamMembers(ctx context.Context, client *Client, team *ProjectTeam) error {
	revokes, err := s.repo.ListMembersToRevoke(ctx, team.ID)
	if err != nil {
		return fmt.Errorf("gitlab: sync members: list revokes: %w", err)
	}
	var failed error
	for _, m := range revokes {
		if err := s.revokeTeamMember(ctx, client, team, m); err != nil {
			failed = errors.Join(failed, err)
			if recErr := s.repo.RecordRevokeError(ctx, team.ID, m.UserID, err.Error()); recErr != nil {
				failed = errors.Join(failed, recErr)
			}
		}
	}

	pending, err := s.repo.ListMembersNeedingSync(ctx, team.ID)
	if err != nil {
		return errors.Join(failed, fmt.Errorf("gitlab: sync members: list pending: %w", err))
	}
	if len(pending) == 0 {
		return failed
	}
	glMembers, err := client.ListProjectMembers(ctx, *team.GitlabProjectID)
	if err != nil {
		return errors.Join(failed, fmt.Errorf("gitlab: sync members: list gitlab members: %w", err))
	}
	byGitlabUserID := make(map[int64]ProjectMember, len(glMembers))
	for _, m := range glMembers {
		byGitlabUserID[m.ID] = m
	}
	for _, m := range pending {
		conn, connErr := s.repo.GetConnection(ctx, team.OrgID, m.UserID)
		if connErr != nil {
			msg := "member has not connected their GitLab account yet"
			s.recordMemberSyncResult(ctx, team.ID, m.UserID, SyncStatusFailed, &msg)
			continue
		}

		var syncErr error
		if existing, isMember := byGitlabUserID[conn.GitlabUserID]; !isMember {
			syncErr = client.AddProjectMember(ctx, *team.GitlabProjectID, conn.GitlabUserID, m.GitlabAccessLevel)
		} else if existing.AccessLevel != m.GitlabAccessLevel {
			syncErr = client.EditProjectMember(ctx, *team.GitlabProjectID, conn.GitlabUserID, m.GitlabAccessLevel)
		}
		if syncErr != nil {
			msg := syncErr.Error()
			s.recordMemberSyncResult(ctx, team.ID, m.UserID, SyncStatusFailed, &msg)
			continue
		}
		current, err := s.repo.MarkMemberSynced(ctx, team.ID, m.UserID, conn.GitlabUserID)
		if err != nil {
			failed = errors.Join(failed, err)
			continue
		}
		if !current {
			failed = errors.Join(failed, client.RemoveProjectMember(ctx, *team.GitlabProjectID, conn.GitlabUserID))
		}
	}
	return failed
}

func (s *Service) revokeTeamMember(ctx context.Context, client *Client, team *ProjectTeam, m ProjectTeamMember) error {
	gitlabUserID := m.GitlabUserID
	if gitlabUserID == nil {
		conn, err := s.repo.GetConnection(ctx, team.OrgID, m.UserID)
		if err != nil && !errors.Is(err, ErrNotFound) {
			return fmt.Errorf("gitlab: revoke member: %w", err)
		}
		if err == nil {
			gitlabUserID = &conn.GitlabUserID
		}
	}
	if gitlabUserID != nil {
		if err := client.RemoveProjectMember(ctx, *team.GitlabProjectID, *gitlabUserID); err != nil {
			return fmt.Errorf("gitlab: revoke member: %w", err)
		}
	}
	return s.repo.FinishRevoke(ctx, team.ID, m.UserID)
}

func (s *Service) SyncAllPendingTeams(ctx context.Context) error {
	teams, err := s.repo.ListTeamsNeedingSync(ctx)
	if err != nil {
		return fmt.Errorf("gitlab: sync all pending teams: %w", err)
	}
	for _, t := range teams {
		if err := s.SyncTeamMembers(ctx, t.ID); err != nil {
			slog.ErrorContext(ctx, "gitlab: sync team members failed during sweep", "team_id", t.ID, "error", err)
		}
	}
	return nil
}
