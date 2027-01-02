# backend/internal/mistakes

## models.go

Trend, status and counts are derived at read time (no stored snapshot): one learner's ledger is small. Revision
reuses the SM-2 engine (`source_type="mistake"`), not a second scheduler.

### `const DefaultListLimit`
A fixed cap, not pagination: a most-recent-first feed.

## repo.go

### `var statusDerivationCTE`
"resolved" = linked SRS card at `MasteredIntervalDays`, or (knowledge_memory on) the "m:<id>" knowledge point is
fixed, mastered or known.

### `func (Repo) List`
The CTE already has its own WHERE, so filter detection uses `outerHasWhere`, not a string scan.

## routes.go

Gated on `practice.use` because logging a mistake enqueues an LLM job.

## service.go

### `func (Service) LogMistake`
Mistake and card are written in one transaction. The AI card job is queued after commit; a queueing failure is only
logged, since an error would invite a duplicate retry of saved mistakes.

## snap.go

### `func sameCategory`
Containment alone never merges ("SQL injection" is not "SQL").

## weakspots.go

### `func (Repo) WeakSpots`
A group is resolved only when every entry is; returns Limit+1 rows as the has-more signal.

## weakspots_test.go

Keep the gaps between inserts unequal: with equal gaps the status depends on microseconds.
