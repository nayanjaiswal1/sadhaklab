# backend/internal/knowledge

## batch.go

### `RecordBatch`
Retry with the same `idemKey` is a no-op per item. Input is validated before any write; if a later write
fails, items already recorded under the key are voided, so an error means nothing was saved.

### `placeBatch`
Resolves every item's concept before writing. A new concept needs a readable name (`CheckNewTopicName`: no
`a/b` paths or `a.b` keys, `next.js` allowed) and a real subject (`CheckSubject`); a known one needs neither.

## concepts.go

### `patchSection`
Owner edits skip the near-duplicate check; only an exact body collision in the concept is `ErrDuplicate`.

### `lockConcept`
Serializes writers of one concept's sections; the same lock `AddSections` takes.

## context.go

### `fit`
Sheds in a fixed order to stay under `MaxContextTokens`: rollups, error detail (lowest-ranked first),
clusters, then targets.

### `Context`
ponytail: importance and goal date are not wired (a point has no path), so rank is overdueness plus gap bonus.

## days.go

### `Days`
One read feed serves both notebook views: `/learning/subjects?view=days` and `?view=timeline`. Timeline is
behind `notebook_timeline` (default off). Only `source='journal'` notes are editable. Paging is by day:
`before` is exclusive. MCP `list_journal_entries` does not use this feed (it uses `entries.Repo.ListEntries`).
Knowledge points are in the By-day feed so a batch of saved questions shows on that day.
ponytail: a page carries the full text of 14 days; fetch text on open if a page passes about 2 MB.

## edit.go

### `Edit`
All edits in one transaction; points are locked up front in a fixed order so two batches cannot deadlock.

## routes.go

### `RegisterRoutes`
The caller passes `practice.PermUse`: `practice` imports this package, so it cannot be named here.

### `conceptKey`
Keys contain "/" and "%". Decode exactly once: only when chi routed on `RawPath`, else "100% coverage"
is corrupted.

## rules.go

### `package`
`concept_attempts` is the append-only ledger and only source of truth; `user_concept_state` is a cache that
`Service.Recompute` rebuilds with the pure rules here.

### `MasteryIntervalDays`
Must equal `mistakes.MasteredIntervalDays` (pinned in `rules_ext_test.go`; importing it would cycle).

### `MasteryMinWeight`
Set so graded passes can reach mastery and self-reports (`SourceWeight` 0.5) alone cannot.

## questions.go, service.go

### `LinkPoint`
Stores no question text in knowledge; `qbank` owns it. Merging points moves their questions
(`Repo.mergePoints`).

### `RecordTx`
A question attempt and its knowledge attempt commit together; `PointKey`, when set, skips label snapping.

### `placeConcept`
A concept lives in one subject. The existing one wins; a caller's subject applies only to a new concept or one
filed under its own name (earlier points and notes move with it). `Record`, `LinkPoint` and `AddSections` all
use it, so one lesson cannot land in two folders.

### `Undo`
Voids the attempt; the ledger row stays.
ponytail: the point is read before it is locked; an attempt moved by a concurrent `Merge` is recomputed under
the old key, and the next `Recompute` repairs it.

### `Merge`
Locks both points in a fixed order so opposite merges cannot deadlock.

### `occurredAt`
Client clocks are clamped to the last 24h; `SourceBackfill` keeps the original time.

## repo.go

### `ensurePoint`
A per-user lock keeps two new points from taking the same ref.

### `mergePoints`
Rows whose idempotency key already exists on the target are dropped as duplicates.

## note.go

### `Fingerprint`
Must match SQL `content_fingerprint()` (case and whitespace insensitive md5).

### `Note`
The ledger is derived data: a failure is logged and never fails the user's action.

## sections.go

### `AddSections`
The concept is snapped by trigram similarity (agent-written keys drift) unless `Exact`; repeated and
near-identical bodies are skipped.

## twins.go

### `canonLabel`
Labels equal after dropping a 1-2 digit suffix like "(2)" are one point (a year in brackets is kept), so a
model appending "(2)" cannot make a copy.

## sig.go

### `CleanSig`
Runs on write, fold and read: drops long or request-like text so an instruction the student typed never shows
as a recurring error. `MistakeSig` uses sub-topic or category, not the student's corrected text.
