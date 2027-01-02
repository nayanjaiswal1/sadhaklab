# backend/internal/digest

## cadence.go

### `DueCadences`

Anchored on the user's first digest_date, not a fixed epoch, to spread AI calls across nights. No prior digest means
no periodic cadence (day 0 would match all of them).

### `MergeCadences`

All cadences due the same night merge into one email (one email per user per day).

## models.go

### package

Reads from activity, paths and srs without owning copies; due SRS cards are folded in so there is one nightly email.

## render.go

### `Render`

Every section works without AI and an AI failure never drops the email (it would break streak habits). A mistake's
corrected text and a flashcard's Back are never printed: they spoil recall.

## mistakes.go

### `ParseAISections`

AI output is grounded: `mistake_fix` survives only for a category that was supplied.

## repo.go

### `emailSendHandler`

String copy of `handlers.HandlerEmailSend` (importing `jobs/handlers` would cycle). Keep them in sync.

### `Repo.InsertDigest`

The cap is `revision_digests` UNIQUE(user_id, digest_date), so a racing retry is a no-op. `jobs.Enqueue` takes a pool,
not a tx, so the email job is a separate write: if enqueue fails after the insert, a retry does not resend it.
Only the emailed copy carries the unsubscribe footer; the stored body stays link-free.

### `Repo.gatherPathDays`

Uses `paths.TodayAndOverdue` so digest, reminders and MCP agree on what is due.
