# backend/cmd/server

## erasure.go

### `runErasureCmd`

`server erased-ids` and `server reerase` replay account erasures after a restore (`docs/ops/backup-dr.md`).

## main.go

### `main`

- `REDIS_URL` is a full URL (`redis://` or `rediss://`): parse it into Options, never pass it as `Addr`.
- Lab workspace and grader bundles go only to the private store: the ordinary bucket is public-read and grader
  bundles hold hidden tests and reference fixes.
- The usage recorder wraps the quota, so a quota-rejected call is still recorded as a quota hit.
- In production the API process never talks to Docker; the socket is on the lab host behind the mTLS lab agent.
- A bad warm-pool override is fatal: an operator must not believe a misbehaving image stopped warming.
- Services for jobs are second instances apart from `internal/api/router.go`; wiring a job needs (for example the
  GitLab `SetWorkItemLinker`) must be set here too. Webhook ingest always runs as a job, so this is the linker
  that matters in production.
- `ReadHeaderTimeout`, not `ReadTimeout`: `ReadTimeout` cancels `r.Context()` mid-handler (broke lab Check
  requests over 15s). No `WriteTimeout`: it kills long SSE streams.

### `cronJobs`

- Warm-pool and resume job timeouts must exceed `labs.ProvisionTimeoutSeconds` (180s), or slow successful warm
  starts log as timeouts and ticks can overlap.
- Per-user digest and SRS jobs run hourly and match each user's own timezone; do not make them daily.
- Platform recipes have no verify cron: CI verifies them and deploy imports them (`coursegen blocks import`).
- Due flashcards ride in the `digest.nightly` email; there is no separate review-reminder job.
