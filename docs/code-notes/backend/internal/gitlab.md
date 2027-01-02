# backend/internal/gitlab

## access.go

### `func (Service) RequireProjectAccess`

Project, team, checkpoint and proposal routes are checked against the owning project's group. A group-less
(workspace-origin) project is manager-only. Unknown, foreign-org and malformed ids are 404.

## client.go

### `func NewClient`

Must keep `netguard.NewHTTPClient`: the base URL is admin input and DNS can change after `validateBaseURL`
accepted it (DNS rebinding), so the address is guarded again at connection time.

### `func (Client) DetectTier`

`/metadata` cannot tell Premium from Ultimate and `/license` needs an admin-scoped token, so any `/license`
failure is expected and falls back to `premium`.

## client_projects.go

### `func (Client) ForkProject`

The fork relationship is always kept (never unfork): template sync opens cross-fork merge requests, which
GitLab rejects outside one fork network. Templates and forks are private or internal, never public, and a
fork's visibility is reset after forking because it inherits the source's.

### `func (Client) ProtectBranch`

A 409 (already protected) counts as success so reprovisioning stays safe.

## handler_connection.go

### `func (Handler) Callback`

Registered with optional auth. The session user must be the user who started the flow, otherwise an attacker
could land a victim's callback on the attacker's connection. The state is stored only as a hash, and the PKCE
verifier lives server-side because a cookie does not survive the cross-site redirect.

## handler_webhook.go

### `func (Handler) Webhook`

Public route authenticated by `X-Gitlab-Token`. Everything except a bad token answers 2xx, quickly: GitLab
disables hooks that keep failing or timing out.

## models.go

### `const SyncStatusPending, SyncStatusSynced, SyncStatusFailed, ...`

`removing` exists so a provisioned member's row is not deleted before the sync job has revoked GitLab access.
`suspending` and `suspended` do the same for a suspended person but keep the row, so the access can come back.

### `ProjectTeamMember.GitlabUserID`

Copied from the connection when access is given, because disconnecting or erasing an account deletes the connection
before the revoke job runs.

### `type ProjectAssignment`

`InstallationID` nil means the org's current default. It is set or cleared through its own endpoint because the
COALESCE-based PATCH cannot express "clear back to default".

## originality.go

### `const shingleK, originalityMatchThreshold`

Line shingles with Jaccard similarity, not language-aware. Upgrade path if it proves gameable: winnowing
fingerprints. Raising the per-project file cap needs MinHash or a longer `originalityScanTimeoutMS`, since
comparison is O(files_a * files_b).

## repo.go

### `type Repo`

Request paths must use the org-scoped getters. `Get*ByID` variants without `org_id` are for job and webhook
paths, which derive the org from the row.

## repo_activity.go

### `func (Repo) UpdateCommitStats`

`ponytail:` `files_changed` stays NULL because GitLab's `stats=true` returns no file count; it would need a
second diff call per commit.

## repo_checkpoint.go

### `func (Repo) FindOpenCheckpointForTeam`

MRs and pipelines bind to the lowest-position checkpoint not yet `graded` for the team (no branch-name
parsing). A merged but ungraded checkpoint therefore still receives the next MR.

### `func (Repo) SnapshotTeamCheckpoint`

COALESCE keeps the first snapshot; later cron ticks or retries must never move it to a newer HEAD.

### `func (Repo) GradeTeamCheckpoint`

The late penalty is always computed from the raw score, so regrading never compounds it.

## repo_team.go

### `func (Repo) DeleteAssignment`

Draft only, and refused while a workspace points at it: deleting a published one would orphan real GitLab
groups and forks.

### `func (Repo) DeleteTeam`

Deletes only MindForge's rows. The GitLab project is deliberately left alone so a DB action cannot destroy a
team's history.

### `func (Repo) ListTeamsByGitlabProjectID`

GitLab project ids are unique only per instance, so several orgs can share one. The webhook is
attributed to the team whose installation secret matches the token.

## service_checkpoint.go

### `func (Service) TryMergeCheckpoint`

All gates (late policy, approvals, CI) read fresh from the DB before any GitLab call. The `merged` write comes
strictly after GitLab confirms the merge: a premature write could claim a merge that never happened, while a
lost write can be re-synced by the MR webhook (only if that checkpoint is still the one the MR binds to).

## service_deadline.go

### `func (Service) SnapshotDueCheckpoints`

Only takes the HEAD snapshot. Late flagging happens in webhook push ingest (`Repo.FlagLateCommits`).

## service_oauth.go

### `func (Service) StartConnect`

Personal connections always use the OAuth application and host of the org's default installation.

## service_provision.go

### `const jobProvisionTeam, jobSyncMembers`

Job keys are string literals in this package because `jobs/handlers` imports `gitlab`. Every `job*` constant
here must match `internal/jobs/handlers/constants.go`.

### `func (Service) ProvisionTeam`

Each step runs only while its precondition holds (no subgroup, fork or hook yet), so retry and reprovision
resume instead of duplicating.

### `func (Service) ReprovisionTeam`

No idempotency key, unlike the automatic triggers (`gl-prov-<teamID>`, which prevents a double fork), so a
staff retry always runs.

## service_roster.go

### `func (Service) enqueueSyncMembers`

No idempotency key on purpose: a fixed key would let only the first sync ever run.

### `func (Service) syncTeamMembers`

Revokes run first and never change state on failure: the row stays `removing`/`suspending` with the error, and the job
fails so it is retried. Marking it `failed` would make the next pass add the person again.

### `func (Repo) MarkMemberSynced`

Reports false when the person was removed while GitLab was being called; the caller then takes the access back.

## service_webhook.go

### `func (Service) HandleWebhook`

Raw events are deduped on `(org_id, event_uuid)` because GitLab redelivers; only a fresh insert enqueues
`gitlab.ingest_event`. Insert and enqueue are not atomic.

### `func (Service) ingestPushEvent`

`ponytail:` the payload has no per-commit GitLab user id, so every commit is attributed to the pusher; wrong
for multi-author pushes. A `GetCommit` author lookup would refine it.

### `func (Service) ingestMergeRequestEvent`

`ponytail:` the MR hook path stamps `merged_at`/`closed_at` with `time.Now()`, not GitLab's event time.
`ai_reviewed_at` is the once-per-MR guard for AI review, re-checked inside the job.

### `func isApprovalNote`

Approval is detected from note text, so it works on Free/CE without GitLab's approvals API. The EE approval
rule created by `maybeCreateEEApprovalRule` is best-effort; `approvals_count` is the real gate. The checkpoint
count excludes the MR author. Known limit: an "unapproved" note does not withdraw an approval.

### `func (Service) maybeRefreshPagesURL`

Uses the `pages` job in `builds[]` as the signal. Some GitLab versions omit it, so then any successful
pipeline calls `GetPages` (404 until first deployment).

### `var ticketKeyPattern`

Duplicates `workspace.TicketKeyPattern` and must stay in sync: `workspace` imports `gitlab`, so the reverse
import would cycle. The same cycle is why `SetWorkItemLinker` is late-bound (nil is a no-op).

## service_labs.go

### `func (Service) PrepareLabRepo`

Satisfies `labs.RepoPreparer`. Nothing to clone (no team, no fork, no personal connection) returns an empty
script and nil error, which labs records as `skipped`. The token is embedded in the clone URL, so it lives as
long as the lab container. `labs` must not be imported here.

## service_workspace_provision.go

### `func (Service) ProvisionWorkspaceProject`

The assignment is deliberately left `draft`: `gitlab.provision_team` assumes a template to fork and would
fail forever for a workspace project. Not idempotent; the caller must only call it while it has no team id.

## service_dashboard.go

### `func (Service) GetTeamCheckpoints`

No membership check: the caller (`workspace`) must already have authorised against the owning project.
