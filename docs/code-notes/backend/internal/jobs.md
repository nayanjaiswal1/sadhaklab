# backend/internal/jobs

## annotation_card.go

### `TaskMistakeCardGenerateLegacy`
Old name of the annotation-card task; the worker still accepts it so jobs queued before the rename drain.

### `EnqueueAnnotationCard`
Callers commit the annotation and its templated card first, so a failed or skipped AI call leaves a working card.
The job carries `llm.OrgFrom(ctx)` so AI usage and failures are billed to that org, not "No organization".

## errors.go

### `RetryAfter`
Re-queues without consuming a retry and never goes dead: unbounded deferral (throttle, open breaker, quota).
Nothing else bounds it: a relay that throttles forever keeps jobs queued.

### `RetryAfterLimited`
At most `limit` runs, then the normal retry budget. Runs are counted from history within `deferralLookback`,
so `limit*d` must stay below it.

## registry.go

### `SetMaxConcurrent`
Cap is per handler across all replicas, exact: re-counted under a per-handler advisory lock at claim
(`ClaimOneCapped`). For handlers that hold a slot for minutes, so they cannot starve the pool.

### `SetResumable`
Only for idempotent handlers: on shutdown the job is re-queued without consuming a retry. Others stay
`running` for the orphan reaper (consumes a retry), so e.g. an email is not resent without bound.

### `OnDead`
Hooks run asynchronously with their own timeout; a panic or hang never affects the worker.

## scheduler.go

### `tickCronJob`
Firings are keyed on the due time, so two leaders or a crash before `next_run_at` is saved cannot queue twice.

### `reapOrphans`
Must `COALESCE(heartbeat_at, started_at)`: a run that dies before its first heartbeat has NULL, which never
compares as stale and would block that cron handler forever.

### `nextCronTime`
Own parser: each field is only `*`, `*/N` or one integer (no lists or ranges), and day-of-month AND
day-of-week must both match (unlike standard cron). UTC.

## store.go

### `claimTx`
The claim and the `job_runs` insert share one transaction: the orphan reaper only sees jobs with a run row.

### `PlatformJobCounts`
Jobs with no org are invisible to `PlatformStats`; the admin list selects them with `org_id=platform`.

## types.go

### `HandlerLLM`
Lives in `jobs` because domain packages cannot import `jobs/handlers` (import cycle through `llm.go`).

## worker.go

### `failUnknownHandler`
During a rolling deploy an old process can claim a job type only the new one knows: it is deferred
(`unknownHandlerDelay` x `unknownHandlerRuns`) before it can go dead.

### `executeJob`
Outcome writes use a context that survives shutdown, or a finished job runs again.

### `runHandler`
Panic stacks go to the log only: the job error is visible to org admins.

## redact.go

### `redactPayload`
Org-admin job responses replace payload strings with "[redacted]" except keys `id`, `ids`, `*_id`, `*_ids`
(payloads hold member PII). Super-admin `/api/admin/jobs` returns the raw payload.

### `redactError`
Email addresses are stripped from `last_error` and run `error` in org responses (send errors wrap the recipient).
