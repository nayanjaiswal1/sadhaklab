# backend/db

## migrate.go

### `migrationLockID`

Advisory-lock key for migrations, also written in `migrate_lock_db_test.go`. Keep it: a release with a different
key would not wait for one still migrating. The migrate Job and booting replicas all take it.

### `RunMigrations`

Chain is squashed into `001_baseline.sql`; procedure in [docs/dev/migrations.md](../../dev/migrations.md).

## queries_db_test.go

### `TestQueriesMatchSchema`

Prepares every constant SQL string under `internal/` against the migrated schema. Queries built at run time are
not covered.

## migrations/036_query_indexes.sql

Indexes came from EXPLAIN against a 6 GB dummy database (`scripts/db-bulk-fill.sh`). `idx_jobs_active` leaves out
finished rows (most of the table). Nightly retention deletes on small tables scan on purpose: an index would cost
every insert.

## seed.go

### `SeedDev`

Fixtures are discovered from the embed FS (a hand-kept list drifted and dev seeding silently no-opped). Order:
`dev_seed.sql`, then `*.generated.sql` (needs its org and users), then the rest. All statements are idempotent;
runs only in development against a local database.

## migrations/044_course_permanent_delete.sql

Instructors hold `courses.delete`, which also opened the permanent delete, even for courses they did not create. The new
code goes to `tenant_admin` only. Custom roles do not get it, because the permanent delete was a day old and nobody had
chosen to give it; an admin can add it.

## migrations/040_booking_policy_permission.sql

The org-wide booking policy got its own permission because instructors holding
`mentoring.manage_session_booking` could also change it. It went to `tenant_admin` and custom roles that had the
old code; system roles are shared by all organizations.
