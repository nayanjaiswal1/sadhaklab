# backend/internal/workspace

## github.go

### `const githubHTTPTimeout`

Unauthenticated-capable GitHub call made inline in the manager's rank request, so it must stay bounded.

### `type githubAppAuth`

The sign-in OAuth app's client id/secret as Basic auth: lifts public reads from 60/hr per IP to 5,000/hr. No user token.

### `func fetchGitHubSignal`

Best-effort ("" on any failure, ranking continues). Aggregates only: login, bio and repo names are identity and the
rank model must never see who the applicant is.

## handler.go

### `func maskShareToken`

The share token is credential-equivalent: only owner or overseer may receive it, on every response carrying a Project.

## handler_export.go

### `func (Handler) ExportCSV`

Rate limit before the first byte. The CSV streams straight to the response, so a later failure can only be logged.

## handler_recruiting.go

### `func hashEmail`

Rate-limit keys use the hash, never the raw address.

### `func publicHeaders`

Every public workspace route must send these no-index/no-cache headers.

### `func (Handler) GetPublicProject`

Unknown, draft, closed and rotated tokens give the same 404 body at the same rate limit, so a scanner cannot tell
them apart.

### `func (Handler) SubmitInterest`

Every well-shaped submission gets the same 202; only a malformed body gets 422.

## middleware.go

### `func ResolveProjectRole`

Read live, never cached, so a removed member loses access on the next request. A non-member (or other org) gets
ErrNotFound (no existence leak); an active member below the minimum gets ErrForbidden.

### `type ProjectCtx`

Project id, org id and role come from here, never from the request body. Overseers get owner rights but never bypass
separation of duties (sod.go).

## models.go

### `package`

Owns `workspace_projects` and children. It never writes the legacy `project_requirements` or `project_applications`
tables, which are unused orphans.

## models_phase3.go / models_phase4.go / models_phase5.go

### `type Standup`, `var TicketKeyPattern`

A ticket key in commit/branch/MR text links only if its prefix belongs to the workspace owning the pushing team.
Keys in standup blockers are display-only: no status change.

### `type PersonMetrics`

Coaching, not ranking: never sorted by a score.

### `type MyFeedback`

The rated member sees average and comments only after the window closes AND >= `FeedbackMinRaters` distinct raters, with
no rater ids or timestamps and comments sorted by text. Individual ratings (`PeerFeedbackRow`) are owner/overseer only.

## repo.go

### `type Repo`

Every query is scoped by project_id (and org_id where the project is looked up), so a row id from another project
never matches. Locks taken in `InTx` must span both the check and the write.

## repo_ai_cache.go

### `func (Repo) SetAICache`

First write wins (ON CONFLICT DO NOTHING); callers re-read rather than trust their own value. `SetAICacheForce` is the
one exception, for an explicit weekly-summary regenerate. Assignee suggestion is never cached (WIP changes constantly).

## repo_assignees.go

### `func (Repo) ListOpenAssignmentsForUser`

All roles on open items are dropped when a member leaves; history on done/wont_do items is left alone.

## repo_dashboard.go

### `func (Repo) Burndown`

ponytail: Open is derived from cumulative created-vs-closed events, not a daily WIP snapshot, so a reopened item can
skew one historical day; add a nightly snapshot if exact history matters. Today's point is exact.

### `func (Repo) ListDoneItemTitles`

Reads work_item_events, not work_items, so a since-reopened item still counts for the week it was done.

### `func (Repo) PersonMetricsRows`

ponytail: AttendancePct, StandupsPosted, EstimateAccuracy, ReopensCaused and ReviewResponseHrs stay zero; add the
queries with the UI that shows them. Each count is its own lateral subquery so joins do not multiply them.

## repo_gitlab.go

### `func (Repo) GetProjectByTeamID`

Reads gitlab's tables with raw scoped SQL because that package's repo layer is private.

### `func (Repo) UpsertWorkItemGitlab`

Unique on (item_id, kind, gitlab_ref), so webhook redelivery is safe.

## repo_inactivity.go

### `func (Repo) ListActiveMembersLastActivity`

Last activity is floored at joined_at so a new member is never flagged. `lastActivitySQL` is shared with the dashboard.

## repo_interest.go

### `func (Repo) UpsertInterest`

An anonymous submit never touches a row tied to an account; an account takes over only an unclaimed or its own row.
Only 'new' rows and 'rejected' rows past the reapply cooldown refresh; other cases return false and look like success.

### `func (Repo) AcceptInterest`

The caller must have checked the seat count in the same tx; the project row lock serializes concurrent accepts.

### `func (Repo) PurgeInterests`

Batched (`purgeBatchLimit`) to keep the transaction and lock set small. Old joined rows are PII-scrubbed, not deleted.

### `func (Repo) InterestExistsForEmail`

Rejected rows may reapply, and an unclaimed anonymous 'new' row does not count: the logged-in applicant adopts it.

## repo_items.go

### `func (Repo) LockWorkItem`

Every write path locks the item row before checking anything. Order: project graph lock, then item, then feature, then
epic.

### `func (Repo) ListSimilarItems`

The trgm threshold is SET LOCAL: set_limit() is session-scoped and unsafe behind the Neon pooler.

### `func (Repo) LockMemberRow`

The WIP-limit check holds this lock across its count and the transition write.

## repo_links.go

### `func (Repo) LockItemGraph`

Per-project xact advisory lock serializing every blocks-cycle check and Move's ancestor rewrite. Transaction-scoped
because a session lock would leak across pooled connections. Call before `LoadBlocksEdges`.

## repo_members.go

### `func (Repo) UpsertMember`

Reactivates only a left/removed row; an active or invited row returns ErrAlreadyMember.

### `func (Repo) SwapOwner`

The caller holds the project lock. The current owner is looked up by role, not trusted from input, because an overseer
can act as owner without holding the row.

### `func (Repo) DeleteTrack`

Known gap: no "track in use" check. The work_items track FK does not cascade, so deleting a used track fails with a raw
database error.

## repo_project.go

### `func (Repo) LockProject`

Status changes and seat-affecting writes hold this FOR UPDATE lock across check and write.

## repo_release.go

### `func (Repo) LockRelease`

UpdateRelease does its status check and writes (including release_snapshots) under this lock. A released release's
notes come from the snapshots, not live items.

## repo_sprint.go

### `func (Repo) SprintStartedAt`

Sprints have no event table: the start time is the row's updated_at from StartSprint. Any other write to an active
sprint row would shift it.

## repo_timelog.go

### `func (Repo) LockDailyMinutes`

Per-user-per-day advisory xact lock; the daily-cap check and the write it gates share the transaction.

### `func (Repo) LockTimeLogRow`

Locked so ownership and edit-window checks cannot change before the write.

## routes.go

### `func (Handler) RegisterRoutes`

The caller applies RequireAuth and RequireCSRF. AI suggestion routes are idempotent per Idempotency-Key so a retry
never pays for a second LLM call. Rules the gates cannot express (e.g. `polish=true` on release notes, description-only
edits while paused) are enforced in the service.

## routes_project.go

### `func (Handler) RegisterGroupProjectRoutes`

Mounted inside the gitlab_integration feature-flag group; gated on projects.manage plus mentor access to the group.

## service.go

### `type Deps`

The jobs-only Deps (cmd/server/main.go `workspaceSvcForJobs`) leaves Calendar, Certificates and Profile nil.
gitlab reaches back only through the late-bound `gitlab.WorkItemLinker`: gitlab never imports workspace.

## service_ai.go

### `const interestRankDelimiter`

Wraps every applicant-supplied field in the prompt; it is stripped from the raw text first so input cannot forge a
closing tag.

### `func buildInterestRankPrompt`

Never includes name or email; for the portfolio link only the host, and it is never fetched.

### `func (Service) RankInterest`

Runs only on a manager's click, never on submit. Cached on the row until the applicant submits again.

## service_ai_suggest.go

### `const jobWorkspaceAIWeeklySummaryProject`

Job name literals here, in service_gitlab.go and service_recruiting.go must match
`internal/jobs/handlers/constants.go`: handlers imports workspace, so they cannot be imported back.

### `func (Service) suggestItems`

Every AI method: cache first (except SuggestAssignees), delimited untrusted input, JSON mode, per-project daily cap.
Suggest-only; nothing writes work items, assignees or specs.

## service_brief.go

### `func (Service) ApproveBrief`

The brief is agreed only when the owner and a different manager/track lead approved the same wiki version and
requirement version (`IsBriefAgreed`). The role is stored as held at approval time.

## service_doc.go

### `func (Service) RequestDocChange`

Wired via wiki.SetPageUpdateHook (internal/api/router.go) and runs inside the wiki UpdatePage transaction, so the
reopen and notification commit or roll back with the edit. A page that is not a feature spec is a silent no-op.

## service_execution.go

### `func (Service) transitionTx`

The only status-change path (API, duplicate close, GitLab automation). `SkipRoleCheck` skips actor/ownership checks
only; separation-of-duties checks always run. The detail view previews transitions with the same `checkTransitionGate`.

## service_feedback.go

### `func (Service) BuildMemberReport`

Peer rating visibility: owner/overseer always; the member after window close and >= 3 raters; managers and track leads
viewing someone else never.

## service_gitlab.go

### `func (Service) runGitlabAutomation`

Forward-only. Gate errors, including ErrSoD, are skipped silently so webhook ingest never fails on them and SoD is
never bypassed.

### `func (Service) enqueueGitlabSync`

No idempotency key on purpose: duplicates are harmless because the reviewer sync replaces the whole set.

### `func generateGitlabSlug`

Key prefixes are unique only per org while GitLab paths are global, hence the project-id suffix.

## service_meetings.go

### `var meetingNotesTitles`

Scheduling is two commits (calendar.Service.CreateEvent has its own tx): a later failure leaves a harmless orphan
calendar event.

## service_planning.go

### `func planningQuadrant`

Quadrant keys (plan, do_now, eliminate, park) are the frontend's contract; titles shown are Eisenhower ones. Emission
order is the 2x2 reading order the matrix axes assume.

### `func stableIntID`

AeIssue.ID is derived from the uuid because key_num repeats across projects.

### `type AeIssueDetail`

Not built: always nil. Response shapes mirror frontend/lib/server/gitlab-planning.ts.

## service_project.go

### `func writeAudit`

Best-effort: an audit failure never fails the mutation.

### `func (Service) CreateProject`

The wiki space slug carries the key prefix because wiki_spaces.slug has no DB unique constraint.

### `func (Service) SetProjectStatus`

GitLab repo archiving happens after commit and is log-only on failure, so GitLab can never block the status change.

## service_assignment.go

### `const assignmentRequirementFiller`

Pads a short project description to RequirementMinLen.

### `func truncateRunes`

The limit is in bytes (cut on a rune boundary), despite the name.

### `func (Service) CreateAssignmentWorkspace`

Team, roster, workspace, members, requirement and wiki space are one tx; provisioning is enqueued after commit.

## service_recruiting.go

### `func (Service) SubmitInterest`

New, duplicate, already a member, reject cooldown, honeypot and closed project all return nil: the public form never
reveals which. The logged-in `ApplyInterest` may say why, since there is no enumeration risk.

### `func (Service) GetPublicProject`

A live project with applications off, deadline passed or seats full renders Open=false with a reason, not 404.

### `func (Service) enqueueInviteEmail`

The invite token is minted inside the job, so no plaintext credential sits in a job payload.

## service_teamgit.go

### `func validateOwnerHandoff`

An owner may only fork to themselves; transfer moves the team's shared project and stays staff-only. Everything is
validated before GitLab state changes; the source is unarchived inside the handoff job.

## sod.go

### `func SodCheck`

The single separation-of-duties check; nobody (owner, manager, overseer) skips it. Call it inside the tx after the item
row is locked. review_code: reviewer and not developer. approve_doc: reviewer who authored no spec version since the
last approval. test_pass/test_fail/set_done: not a developer.

### `func ValidateAssigneeRoles`

reviewer != developer and tester != developer have no DB constraint (only one-owner does); this is the only check.

## statemachine.go

### `type Machine`

The only place lifecycle edges and the item hierarchy live. Epic and feature status is a roll-up, never set by hand
(except wont_do).
