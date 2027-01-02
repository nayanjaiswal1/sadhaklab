# backend/internal/db

## pool.go

### `Connect`

`tenant.BindConn` runs on every acquire ([tenant-row-security.md](../../../core/tenant-row-security.md)). pgx takes that
hook only at pool creation, so kit's `db.Connect` is used to wait for the DB and build the config, then the real pool
is opened from it.
ponytail: a throwaway pool is opened once per process start; replace with a kit `WithPrepareConn` option when kit next
changes.
