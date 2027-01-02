# backend/internal/orgstorage

## ledger.go

Each upload is a `course_assets` row; the total is in `usage_counters`, so reserve is one atomic UPDATE.

### `func NewLedger`
`defaultOrgID` (the shared org of individual users) is recorded but never limited.

### `func (Ledger) Reserve`, `func Release`
Reserving a recorded key is a no-op (retry safe). `Release` runs in the caller's tx so delete and decrement commit
together.
