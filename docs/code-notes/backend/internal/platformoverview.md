# backend/internal/platformoverview

## overview.go

### `Overview`
`Ops` (jobs, backups) is null for staff who are not the owner.

### `Queues`
Status filters must match the lists (`ListQueue` in queues.go; `FailedWebhooks` uses the `platformpayments` failed
condition), so tile counts agree with what they open.
