# frontend/components/workspace/gitlab
## contribution-breakdown.tsx
Framed constructively, not a shaming leaderboard: zero commits gets a neutral badge.
## team-handoff-dialog.tsx
Default mode: fork for multi-member teams (a solo transfer would strand the others), transfer for solo; overridable.
## workspace-gitlab-section.tsx
The backend answers 409 when the caller has no GitLab team here; `allSettled` turns any failure into a quiet message.
