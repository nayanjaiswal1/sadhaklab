# backend/internal/orgdata

## build.go

### `type table`, `func Build`
Every query takes the org id as $1 and never selects credentials, tokens or password hashes. One repeatable-read
snapshot keeps the files consistent.

## job.go

### `func exportKey`
Deterministic, so a re-run overwrites the object instead of leaking a second one.

### `func (HousekeepingHandler) expireExports`
Delete the object before updating the row: a failed update retries, and a missing key is not an error.

### `func PurgeHistory`
Deletes only activity and attempt-event history, in batches; attempt results are never touched.

## service.go

Every query is scoped to one org; the routes are owner-only.

### `func (Service) Request`, `func (Service) Download`
Audit first: a request that cannot be audited is withdrawn, and a download is audited before bytes leave.
