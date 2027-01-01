package handlers

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/mindforge/backend/internal/gitlab"
	"github.com/mindforge/backend/internal/jobs"
)

type GitlabHandoffHandler struct {
	svc *gitlab.Service
}

func NewGitlabHandoffHandler(svc *gitlab.Service) *GitlabHandoffHandler {
	return &GitlabHandoffHandler{svc: svc}
}

func (h *GitlabHandoffHandler) Handle(ctx context.Context, job jobs.Job) error {
	var payload gitlab.HandoffJob
	if err := json.Unmarshal(job.Payload, &payload); err != nil {
		return fmt.Errorf("handlers.gitlab_handoff: decode payload: %w", err)
	}
	if job.OrgID == nil || payload.TeamID == "" || payload.UserID == "" {
		return fmt.Errorf("handlers.gitlab_handoff: job has no organization, team or user")
	}
	if err := h.svc.RunHandoff(ctx, job.ID, *job.OrgID, payload); err != nil {
		return fmt.Errorf("handlers.gitlab_handoff: %w", err)
	}
	return nil
}
