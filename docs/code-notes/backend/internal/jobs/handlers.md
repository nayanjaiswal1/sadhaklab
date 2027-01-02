# backend/internal/jobs/handlers

## analytics.go

### `runCleanup`
Each table is purged in its own transaction: a missing table (42P01) aborts a Postgres transaction, which
would otherwise block the remaining tables. One invalid statement must not stop later steps.

## assessment.go

### `assessmentExpireBatchLimit`
Smaller than other reaper batches because each force-submit can make Judge0 grading calls.

## digest_nightly.go

### `DigestNightlyHandler`
Hourly cron; only users whose local hour is `digestSendHourLocal` are enqueued. This digest replaced the
separate "cards due" email, so a due flashcard alone is enough to send.

### `optedOut`
No `user_profiles.notifications.<key>` row means enabled: the feature grant is the opt-in.

## digest_user.go

### `DigestUserPayload`
Cadences are decided once by the fan-out and carried in the payload; recomputing could disagree at a boundary.

### `Handle`
`revision_digests` UNIQUE(user_id, digest_date) is the real once-a-day guarantee; the pre-checks only save
an AI call.

### `generateNarrative`
Never fails the job: no budget, no consent or a bad reply still sends the deterministic body. Consent matters
because the prompt is built from the user's own notes.

## email.go

### `Handle`
Order: recipient-shape check, shared circuit breaker, per-org quota. Throttle and guards return
`jobs.RetryAfter`; 5xx SMTP rejections are `jobs.Permanent`. Breaker and quota fall back to per-process state
when Redis is down.

### `emailCategory`
A notification with List-Unsubscribe is marketing; everything else is transactional (unsubscribe never blocks it).

### `logSubject`
Emails with a one-time code log a generic subject so the code never lands in `email_log`. `scrubToken` removes it from the
job after sending.

### `finishLog`
Failures after the mail left are only logged: failing the job would resend it.

### `scrubToken`
Removes the raw single-use token from the delivered job's payload.

### `checkOrgQuota`
Day window is checked first so a day-blocked send does not also burn a minute slot.

## eval.go

### `NewEvalDeadHook`
A dead eval job flips the attempt to `eval_failed`, so the student is not left polling forever.

### `Handle`
Rerun must not redo finished work. Loading the attempt also verifies it belongs to the job's org.

### `enqueueEmailNotification`
Inserts into `jobs` directly to avoid an import cycle; the idempotency key prevents duplicate mail on retry.

## invite.go

### `sendInviteEmail`
The token is never logged (it is a credential). Brevo API is used when configured, for hosts that block SMTP.

### `Handle`
Conflicts (already member, pending invite) are skipped; role-grant errors fail fast; transient errors let the
other emails run, then retry the chunk.

## group_import.go

### `queueImportInviteEmail`
Never log the invite token. A queue failure is non-fatal: the invitation can be resent from the group page.

## knowledge_backfill.go

### `KnowledgeBackfillHandler`
Uses the live mistake writer's idempotency key (`knowledge.IdemMistake` + annotation id), so retries and
already-noted mistakes add nothing and list rows can link to points.

## mistake_labels_backfill.go

### `mergeUser`
The first merge keeps the old label in `meta.category_original`, so it can be undone.

## lab_bundle_gc.go

### `labBundleGCGrace`
Deletes only keys tombstoned in `lab_bundle_retired` that nothing references, after this grace. Never list the
bucket and delete unreferenced objects: that destroyed prod bundles (see `labbuild` `GCBuilds`).

## lab_monitor.go

### `Handle`
Flush Redis heartbeats before the idle check, or a student typing now is struck as idle. Samples run in
parallel (`docker stats` takes 1-2s per container).

### `terminate`
Marks the session and flag row first, then kills; a failed kill is reaped by `lab.cleanup_containers`.

## labs.go

### `Handle`
Flush heartbeats before any pass reads `last_active_at`. `expires_at` is a hard cap nothing may extend. Idle
sessions are paused, not killed; a runtime that cannot pause (Kubernetes) ends them only after
`IdleTimeoutMinutes + IdleReapMinutes`.

### `closeSessions`
The UPDATE carries `labs.NonTerminalStatusSQL`, so a session the user or verify closed meanwhile keeps its
status. Sessions whose required tasks passed (`labkinds.CompleteOnFinish`) close as completed.

### `reapStuckProvisioning`
Backstop for a restart mid-provision: `lab_sessions_one_active` would block that user forever. The guarded
UPDATE runs before the Kill, so a session that came up meanwhile keeps its container.

### `notifyRepeatedProvisionFailures`
Duplicate of the `labs.Service` method; both must use `labs.ProvisionFailureCircuitBreakerThreshold/Window`.

### `sandboxRows`
Fail safe: a DB error or an unparsable name counts as in use, so nothing possibly live is removed.

### `validateSandboxLive`
Age from `StartedAt`, not creation: time a Pod spends Pending must not eat a live build's budget.

## leetcode_sync.go

### `LeetcodeSyncUserHandler`
Capped at one running job and holds its slot for `leetcode.AutoSyncPause`, so LeetCode sees one paced client.

## llm.go

### `deferThrottled`
Only for tasks that leave their row untouched on failure; a task that already marked its row failed must not
run later. `llmThrottleRuns` spans at least a day to outlive a daily quota.

### `markGenerationFailed`
Uses a context detached from the job's: after an AI timeout the job context is usually dead and the row would
stay "generating".

### `requireOrgScope`
Tenant isolation: every task here must check the loaded row against `job.OrgID` (nil job org = platform-wide).

### `handleRoadmapGenerate`
`ReplaceTree` applies only while status is `generating`, so a retry never overwrites a finished roadmap.
Failures are permanent (the AI call is paid); the user retries with Regenerate.

### `handleInterviewReview`
Feedback is stored only if `feedback_at` is NULL, guarding concurrent runs.

### `handleAnnotationCardGenerate`
One AI call per annotation: `meta.card_ai` is checked first and set in the card-rewrite transaction.

### `NewRoadmapDeadHook`
`HandlerLLM` is shared, so it acts only on `roadmap_generate`, and ignores a dead job when a newer
generation job is live.

## roadmap_stale_sweep.go

### `roadmapStaleAfter`
Must stay well past the generation job's timeout, so only lost jobs are failed.

## retention_purge.go

### `retentionStep`
Only a step with `allowAuthEventsDelete` may bypass the `auth_events` append-only trigger, per transaction.

### `retentionSteps`
ponytail: keyed job rows other than cron firings stay, because the key stops a one-time job running again;
add per-key windows if they pile up.
`content_embeddings` has no FK (three source tables), so orphans are swept here. ponytail: rows of a model no
longer configured stay until their source is deleted; add a model filter if `EMBED_MODEL` changes often.

## workspace_invite_email.go

### `WorkspaceInviteEmailHandler`
The token is minted just before sending, so no plaintext credential sits in a job payload. Never log it.
