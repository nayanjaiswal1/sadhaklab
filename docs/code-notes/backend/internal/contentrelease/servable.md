# backend/internal/contentrelease/servable

## servable.go

### package

Depends only on pgx so `courses` and `labs` can import it without a cycle through the verify runtime.

### `Resolve`, `JoinSQL`, `WhereSQL`, `ReleaseIDSQL`

Only entry points for new activity (enroll, start a lab session) call this; existing enrollments and running sessions
are unaffected. Set-based enrollment inserts embed the SQL fragments instead: keep them equal to `Resolve`.
