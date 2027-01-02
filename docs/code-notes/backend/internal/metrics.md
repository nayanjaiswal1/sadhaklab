# backend/internal/metrics

## backup.go

### `func RegisterBackupAge`
Alert on `time() - backup_last_success_timestamp_seconds{kind="backup"} > 26*3600`. Call once per process.

## metrics.go

`/metrics` needs the `METRICS_TOKEN` bearer outside local dev (internal/api/router.go).

### `func stuckResolvedRatio`
ponytail: whole-table count per minute; keep a counter pair if the table outgrows that.

## jobqueue.go

Only `one_time` rows are counted: cron rows sit in `queued` between runs and would look like a backlog.
A failed query drops the sample, not the scrape.
