# backend/internal/labbuild

## api.go

### `StartBuild`
A verified build is reused only for the same recipe hash AND lab runtime stamp: one verified by an older
grader is not trusted.

## capacity.go

### `validatePodsSemKey`
Sandbox caps (global and per-org verify) are Redis semaphores, so they hold across replicas.
`LABS_CLEANROOM_MAX_CONCURRENT` is deliberately per process (protects the local node).
A full semaphore never blocks: the job returns `jobs.RetryAfter` on the same job row, bounded by
`Config.BuildDeadline`.

## capture.go

### `captureScripts`
Ticket `{{captured.*}}` text comes from the real output of the broken run, never authored imitations.

## handler.go

### `HandleImportLabset`
The import is file and S3 work outside any transaction, so its audit row follows; an audit failure is reported.

## import.go

### `NewImporter`
No container runtime or Redis: an import can never start a sandbox.

### `ImportLabset`
All-or-nothing: checksums, runtime id, full platform-recipe coverage (unless `Partial`) and current recipe
hash are verified first; uploads happen before the one transaction. Re-import is a no-op; importing an older
labset rolls back by cutting a new task version. Running sessions stay pinned.

## jobs.go

### `DeadHook`
A dead pipeline job marks the build `infra`, not a recipe failure.

### `GCBuilds`
Never deletes a build a lab or task version points at. Deleted bundle keys are tombstoned in
`lab_bundle_retired`, and `lab.bundle_gc` deletes only tombstoned keys. Never list the bucket and delete the
unreferenced: a backend on the wrong bucket lost 190 of 238 referenced prod bundles that way.
ponytail: an upload never committed to a build row is not reclaimed; if orphans add up, tombstone the key at
upload start and clear it on commit.

## labset.go

### `LabsetSchema`
A labset is CI's verified release of platform labs. It is SECRET (graders, fix and cheat overlays, root
causes): private store only, never published or archived. It holds no org or DB ids.

## publish.go

### `publishLab`
Cuts an immutable task version in the caller's transaction; running sessions are pinned to theirs. The version
is cut after the lab row is updated so it pins the new config.

## render.go

### `contentError`
Recipe/block faults fail the build and the job succeeds; any other error is infra and the job retries.

### `variantRowFrom`
The single place a variant row is built, so the job path and the offline labset path cannot differ.

## repo.go

### `Advance`
Status-guarded transitions are what make the jobs safe to retry.

### `FailStuck`
Fails in-flight builds older than the grace with no live render/verify job; they would otherwise hold the
in-flight unique index forever. A legitimate build always has a live job (render enqueues verify before
finishing; deferral re-queues the same row), and the grace covers create-to-enqueue.

## runtime.go

### `runtimeStampPath`
The image stamp hashes grader/renderer/entrypoint, so it changes only when verification code does; unstamped
images fall back to the image ref. The last good stamp is used when a probe cannot run, so a full cluster
never stalls the pipeline.

## service.go

### `RegisterJobs`
Render/verify are capped at `ValidatePodsMax` so they cannot starve the worker pool; all three handlers are
idempotent and resumable.

### `resolveSnapshot`
Rebuilds from the frozen spec, never the live recipe row, and re-checks org scoping.

### `enqueue`
One job row per (handler, build), so a duplicate idempotency key is fine.

## types.go

### `package`
Flow: build row + `lab.recipe_build` (queued, rendering, verifying) then `lab.recipe_verify` (verified or
failed) then publish, only if the recipe hash still matches. Platform recipes are never built in the app (CI
labset + import, no fallback).

### `Report`
Author-facing only, never sent to students.

## verify.go

### `infraChecks`
An expected failure (broken run, cheat) must come from a real probe or test, not from "app did not start".

### `errRunBusy`
Runs without a slot stay pending, finished runs are kept in the report, and the job defers itself.
