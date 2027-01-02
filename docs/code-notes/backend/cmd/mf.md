# backend/cmd/mf

## backfill.go

### `runBackfill`

Reads and builds every bundle before the first DB write.

## migrate.go

### `legacyBaselineChecker`

One-shot migration of the lab cache from whole-bundle image keys to `verify.LabKey`; delete the file (with its
call and test) once the CI host's cache is migrated. It is outside the checker closure (`scripts/checker-id.sh`),
so pinning the baseline does not change the id. Any later change to a hashed file turns the migration off.

### `legacySince`

Only passes from this time on came from a verifier that judges like the baseline; older ones are not carried.

### `legacySkipImage`

`lab-debug` is never carried over: a parallel CI stage retagged it while the old verifier started sandboxes by
tag, so an old key does not prove which image ran.

### `migrateLegacyCache`

Never overwrites, leaves old files alone. ponytail: runtime class is taken from this host (old keys did not
record it); right for the one CI host.

## publish.go

### `runPublish`

Reads every bundle and attestation before the first DB write.

### `publishSlugs`

Courses come from the folders under `--bundles`, not only `BackfillOrder`, which silently skipped newer courses.

## target.go

### `openTarget`

Prints database and blob target before any write and refuses writes without `--yes` or a rehearsal, so a wrong
environment is caught.
