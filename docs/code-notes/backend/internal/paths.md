# backend/internal/paths

## buddies.go

### `Buddies`
Privacy: no user search or list endpoint, nothing is sent to a typed address, nothing ranks buddies. Another user's
progress is readable only through an accepted pair of two still-active members of one org; notes only with their consent.

### `ErrBuddyInvite`
One error for unknown, switched-off or unusable tokens, so a probe learns nothing.

### `Buddies.SetLink`
Opening a link only sends a request; the owner accepts before anything is shared or tracked. Switching the link off
cancels waiting requests, so nobody can be let in afterwards.

### `findLink`
`FOR UPDATE OF up` serialises joins against the owner's buddy count (`maxBuddiesPerPath`).

## day.go

### `advance`
Day arrival is progress-based: a day arrives only once the one before it is done, so an open day waits instead of
piling work onto later days. Reads evaluate in memory and never write; progress, reset, start-date and move-on
writes persist through `syncDayTx` in their own transaction.

### `pathDay.abandonedPause`
ponytail: the table requires resumed_on > paused_on, so leaving on the very day a pause began is not logged.

## generate.go

### `generationMaxRetries`
0: a failed attempt already paid for the AI call and marked the roadmap failed; the user retries with Regenerate,
which counts against `maxGenerationsPerDay`.

### `generationJobTimeoutMS`
The AI call plus catalog matching and the tree write do not fit the default 30s job timeout.

### `Service.startGeneration`
The one path into a generation. Cap check and shell insert run under a per-user advisory lock, commit, then
enqueue, so no pooled connection is held across the queue's own pool calls. The lock is try-only (a waiter would
pin a connection the holder may need). `CountRecentGenerations` counts a generating roadmap with no job yet, which
keeps the cap sound in the commit-then-enqueue window.

## handler.go

### `Handler.GetPathItems`
Optional auth. Anonymous callers read only published or public system lists. A path that is not the caller's and
not published is 404, never 403.

### `ValidateItemFields`
The one field check shared by HTTP handlers and MCP tools. Limits are mirrored by `PATH_ITEM_LIMITS` (and generate
limits by `ROADMAP_LIMITS`) in `frontend/lib/constants.ts`.

## icons.go

### `pathIcons`
Lucide names; keep in step with `PATH_ICONS` in `frontend/lib/paths/icons.tsx`. `maxDurationDays` mirrors the
`paths_duration_days_check` constraint.

## import_solved.go

### `MarkSolved`
An import never downgrades, re-dates or resets progress made here. Solves older than `importRevisionWindow`, or
undated, are marked "no revision needed" so linking an account does not flood the revision queue.

## matcher.go

### `matchThreshold`
An unmatched item is harmless; a wrong link sends the learner to the wrong content.

### `linkResources`
The AI never supplies ids or resource links (see `RoadmapSystemPrompt`); matching is done server-side inside the
org's visibility. `RematchForOrg` re-matches on fork because a copied resource_id may be invisible to the new org.

## repo.go

### `publicPathSQL`
The single "anyone may read this" rule (is_public and finished generating). Presence stats, public MCP, anonymous
item reads, Discover and `canViewSQL` all use it.

### `canViewSQL`
The single visibility rule: system, tracked, published, or creator shares an active org with the viewer.
Subscribe enforces it, so a leaked id or slug grants nothing across orgs.

### `Repo.resolveResources`
Unless the caller owns the path, only published public catalog entries resolve, so a shared roadmap never reveals
private or draft course and lab titles.

### `Repo.ForkList`
A per-user, per-source advisory lock makes lookup-then-insert one step. Idempotent only while the source is still
visible, and only a fork (`forked_from`) counts, never a combine of that one list.

### `Repo.AddItem`
An empty topicTag becomes the item's own id, so the same title in two lists never shares progress.

### `deleteItemTx`
An item with its own tag takes every user's progress and revisions with it; a shared catalog tag keeps progress for
the other lists. The MCP `delete_path_items` revert therefore returns an own-tag item without its progress.

### `Repo.RestoreItems`
ponytail: `metadata.skill` is not restored.

### `Repo.DeletePath`
Soft delete, rows kept; `SnapshotPath` / `RestorePath` restore with the same ids so progress and schedules line up.

## presence.go

### `presenceKind.Detail`
Item text is user-authored and cleaned before it is used as model input.

## reminders.go

### `Reminders.Run`
The unique (user, dedupe key) makes a repeat pass the same day a no-op.
ponytail: matched on the hour, so a 08:30 choice fires at the 08:00 tick; add a sub-hour cron if that matters.

## revision.go

### `applyStatus`
Done is global per topic (one `user_topics` row); confirmation is per sheet (`pathID`), and without one nothing is
confirmed. "todo" only drops the due date and keeps solved_at, revisions and "no revision needed", so a mistaken
un-check loses nothing. Only a first solve awards XP.

### `Repo.BulkProgress`
All or nothing, in order: it is what the path page's debounced save sends.

### `Repo.ResetPathProgress`
Topics also on another tracked sheet keep their row (progress is per problem, not per sheet); notes stay. The day is
restarted before the wipe so the abandoned pause is judged on the real progress.

## roadmap_repo.go

### `roadmapTagPrefix`
Items are tagged `rm:<item id>`, so a fork never shares progress with its source.

### `Repo.FailStaleGenerating`
A roadmap whose job is still pending, queued or running is skipped: failing it would discard a paid result. Hung
running jobs are the orphan reaper's, which fires the dead hook (`MarkFailedIfIdle`: a newer job owns the outcome).

### `Repo.ReplaceTree`
Returns false and changes nothing unless the roadmap is still generating, so a job retry never overwrites a
finished one. The AI name replaces only the placeholder, never a name the owner typed.

## routes.go

### `Handler.RegisterRoutes`
`content.paths` is enforced here because UI gates are UX, not security. Generation also needs `practice.use`
(LLM quota) and is idempotent; re-planning is deterministic, so `content.paths` alone gates it.

## similar.go

### `similarTitleThreshold`
Stricter than pg_trgm's 0.3 default: catches the AI re-creating a topic in new words without blocking lists that
merely share a word. `ForceNew` bypasses.
