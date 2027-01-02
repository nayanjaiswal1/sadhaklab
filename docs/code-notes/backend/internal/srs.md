# backend/internal/srs

## handler.go

### `maxDueCards`
`ponytail:` the handler truncates after loading every due card, so the response is bounded but the query is not. Move
the limit into SQL if backlogs reach thousands.

## models.go

### `CreateCardRequest`
No HTTP route on purpose: a client must not choose the annotation or question a card links to.

## problem.go

### `Execer`
Problem revisions reuse the card tables: one `srs_items` row (`subject_type='problem'`, `subject_id` = topic key) holds
the next due date, and one `completions` row per revision (`seq` = revision number).

## repo.go

### `Repo.OnReview`
A hook because the knowledge ledger imports `srs`, so `srs` cannot import it.

### `GetDueCardsBySource`
Filter `source_type` in SQL before LIMIT; filtering in Go would starve a source behind cards that sort first.

### `DeleteUnreviewedByAnnotationTx`
A reviewed card carries history and is kept when its annotation goes.

### `UpdateCardAfterReview`
Schedule update and `completions` history row are one statement, so history cannot be lost.

## service.go

### `maxIntervalDays`
Caps the SM-2 interval: repeated "easy" answers would overflow into dates Postgres rejects.
