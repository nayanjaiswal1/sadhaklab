# backend/internal/testdb

## testdb.go

### `template`
A kit `dbtest.Template` over the migrations: a shared `postgres:16-alpine` container (`mindforge-testdb`) or
`TESTDB_URL`; each test gets its own clone, so DB tests may call `t.Parallel()`. Without Docker or `TESTDB_URL`,
`New` fails rather than skips.

### `New`
With `TESTDB_RESTRICTED` set (CI does), tests run with `mindforge_app` grants, so row security applies. A test that
changes the schema starts that statement with `SET LOCAL ROLE NONE;` to return to the owner.

## testdb_restricted.go

### `NewRestricted`
Keep the grants equal to `scripts/harden-datastores.sh` (`pg_read_all_stats` is the one extra, for tests that watch
`pg_stat_activity`). A context with no scope counts as all orgs here; the real pool returns `tenant.ErrNoScope`.
