# Migrations

Numbered plain SQL in `backend/db/migrations/`.

## Where it lives

The backend applies them at startup (`db.RunMigrations` in `backend/db/migrate.go`, kit `db.Migrate`);
`make migrate` / `make prod-migrate` apply the same files with psql (`scripts/db-migrate.sh`).
`make migrate-create name=add_x` creates `NNN_add_x.sql` and `.down.sql`.

## Rules

- Never edit an applied migration: `schema_migrations` tracks files by filename.
- Expand/contract only: old and new pods overlap in a rolling update, and rollback runs the old binary on the new
  schema. CI (`scripts/lint-migrations.sh`) flags `DROP`/`RENAME`, `SET NOT NULL`, type changes and `ADD COLUMN ...
  NOT NULL` without a default; a deliberate break carries `-- migrate-lint: allow-destructive <reason>`.
- Write a down for every new migration (local rollback; the runner ignores `.down.sql`). 002 and 003 have none.
- Startup fails if the database has an applied version this release does not ship that sorts at or below the newest
  shipped file (kit `Diverged`). Applied versions sorting above it are ignored.

## Testing queries at size

`PSQL="..." scripts/db-bulk-fill.sh <new-db> <migrated-db> [big] [small]` copies a database and fills every table with
dummy rows (defaults: about 6 GB, 11 million rows). It reads the schema; a table it cannot fill is printed as `skipped`
and belongs in `scripts/db-bulk/special.sql`. Throwaway server only, then `EXPLAIN` there.
`TestQueriesMatchSchema` (`backend/db`) checks fixed-text queries against the schema.

## The baseline

`001_baseline.sql` is the whole schema plus seed rows (permissions, roles, reference data). File names such as
`044_course_library.sql` in older notes were folded into it.

## Squashing the chain

1. Throwaway Postgres, same major version as prod (`k8s/chart/mindforge/values.yaml`). Never a shared DB.
2. DB A: empty, apply the old chain with the real runner, then `pg_dump --no-owner --inserts --rows-per-insert=100
   --exclude-table=public.schema_migrations` (one dump keeps schema, data, `setval` and GRANTs in a loadable order).
3. Make the dump run in one transaction through pgx `Exec`: drop `\restrict`/`\unrestrict`, session `SET` lines, the
   `set_config('search_path', '', false)` line and `COMMENT ON EXTENSION`; make `check_function_bodies = false` a
   `SET LOCAL`; add the `CREATE ROLE labproxy` block (roles are not dumped).
4. Replace `001_baseline.sql` with it (same filename, so existing databases run nothing); delete all other migrations.
5. Gate: DB B (new chain on empty) must dump identically to A, schema and data. DB C (old chain plus sample rows, then
   the new runner) must start, run nothing and keep its rows; after the cleanup below a probe `002_*.sql` must apply.

## Prod cleanup after a squash

The new release starts because the stale rows sort above the newest shipped file. Remove them before the next `002_*`
ships, or that release fails `Diverged`. After rollout is healthy and a backup is taken, on each prod database:

```sql
BEGIN; DELETE FROM schema_migrations WHERE version <> '001_baseline.sql'; SELECT count(*) FROM schema_migrations; COMMIT;
```

The count must be 1. Restart the backend once and confirm it starts. **After the cleanup, never roll back to a
pre-squash image:** it would try to run the old files against a schema that already has them.

## Known schema limits

- `user_permission_overrides` rows carried over from the old `feature_grants` apply in every organization the user
  belongs to. Accepted.
- Partitioning of `attempt_events`, `audit_logs`, `xp_events`, `notifications`, `lab_usage_events`, `srs_reviews` is
  deferred until row counts call for it. Retention targets are in `COMMENT ON TABLE` in the baseline.
- Many per-domain tables were merged into shared ones with a discriminator column (`comments.subject_type`,
  `messages.thread_type`, `assessments.type`, `org_settings` namespaces).
