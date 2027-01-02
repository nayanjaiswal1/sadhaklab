# backend/internal/captures

## extract.go

### `const pdftotextTimeout, maxExtractBytes, maxPDFErrorBytes`
Bounds against hostile PDFs and pages: run time, extracted text (a small PDF can expand hugely) and stderr.

### `type cappedBuffer`
Write always reports success so the child drains instead of hitting a broken pipe. Do not embed `buf`: its
`ReadFrom` would let `io.Copy` bypass the cap.

### `func (cappedBuffer) String`
Returns valid UTF-8: the cap can split a rune and Postgres rejects that.

### `func FetchLinkText`
User URLs go through the SSRF-guarded client (`netguard`).

## handler.go

### `const jobCapturesProcess`
Literal copy of `handlers.HandlerCapturesProcess` (that package imports captures). Keep in sync.

### `func (Handler) requireAIConsent`
Every capture is read by a model, so nothing is stored without AI consent (DPDP s.6).

### `func (Handler) enqueueProcessing`
On enqueue failure the capture is marked failed, not left pending forever.

### `func (Handler) createUpload`, `createFromJSON`
The whole batch is validated before anything is created; after that each item is its own row and job.
ponytail: read-then-insert quota check, so concurrent uploads can overshoot by one request's worth; a per-user
advisory lock if abuse shows up.

### `func (Handler) Dismiss`
Blob delete first, then the row: either failure is retryable and no blob outlives a dismissed row. Dismissed rows
are kept.

### `func (Handler) Promote`
The SRS card must be the caller's before linking. A question duplicate is only linked, never merged; a note
"merge into" appends to the existing entry.

## job.go

### `type Processor`
Never writes entries or SRS items: only the user's promote turns a capture into data.

### `func (Processor) Process`
Idempotent via `MarkProcessing` (claims pending or failed only). AI consent is re-checked in the job. A capture
stuck in `processing` is failed after 15 minutes by the cleanup in `jobs/handlers/analytics.go`.

## models.go

### `type CaptureDetail`
Similar matches are computed on read, never stored (they go stale).

## repo.go

### `const captureMatchThreshold`
Mirrors `entries.journalMatchThreshold`.

### `func (Repo) GetCaptureByID`
No owner filter: for the job only, which checks the payload's user id.

## routes.go

### `func (Handler) RegisterRoutes`
The caller applies RequireAuth + RequireCSRF.
