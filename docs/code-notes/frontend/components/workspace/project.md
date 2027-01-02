# frontend/components/workspace/project
## assignment-leaderboard.tsx
`LeaderboardRow` has no `is_free_rider`, so it is derived from `commit_count === 0`; keep the badge subtle.
## checkpoint-dialog.tsx
Position is create-only: `CheckpointPatch` (backend/internal/gitlab/models.go) has no such field.
## create-assignment-form.tsx
### `DEFAULT_INSTALLATION_VALUE`
Radix SelectItem rejects "", so the sentinel is turned back into an omitted `installation_id`.
## originality-match-row.tsx
### `similarityBand`
Every listed match already passed the backend threshold `originalityMatchThreshold` (0.6), hence only two bands.
## originality-report.tsx
### `ScanPoller`
Polls with router.refresh() while pending/running, skipping hidden tabs (each tick re-renders the RSC tree).
## submission-row.tsx
### `mergeBlockedReason`
Mirrors the gate and check order of `Service.TryMergeCheckpoint` (backend gitlab service_checkpoint.go).
