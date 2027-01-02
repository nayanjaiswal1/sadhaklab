# backend/internal/codingpractice

## handler.go

### `type budget`
Run and Submit have separate rate limits, so sample runs never use up the right to submit.

## service.go

### `package`
Practice modules (`course_modules.type = "coding"`) are not assessments: no attempts, no timer.

### `func (service) problem`
`CheckModuleAccess` is the lesson gate and also the tenant scope.

### `func (service) submit`
XP once per problem (DedupeKey `cp:<problem_id>`); the lesson completes when every live problem is accepted.

### `func redactHidden`
A program can echo stdin, so hidden-case output is dropped.

## run_cache.go

Only sample "Run" results are cached (1h), never Submit. Keep org and user in the key (output is never served to
another learner or tenant) and APP_VERSION (Piston runtimes change on deploy). A time-limit result is not cached.
ponytail: "deterministic" is a word-list heuristic (random, time, date, network, threads, async...); a program
nondeterministic without those words can get a stale result for up to an hour (any edit bypasses). Upgrade: have
the executor report a determinism flag.

## contest*.go

Contests reuse the practice judge but store attempts in `contest_submissions`, so they never mark course progress.
See [docs/learning/contests.md](../../../learning/contests.md).

- `contest_board.go` `buildBoard` is pure and ranks in memory. ponytail: an O(attempts) scan per board request;
  cache the computed board in Redis (contest + cutoff) if contests grow past a few thousand submissions.
- `contest.go` `boardCutoff`: a frozen board is computed from attempts before `ends_at - freeze`, not by hiding
  rows, so ranks stay consistent.
- `contest_finalize.go` grants rewards before the results transaction; badge grants and the XP dedupe key are
  idempotent, so retries are safe.

## help.go (hints and editorial, #787)

- `revealHint` advances only when the requested index is the next one: concurrent or repeated calls reveal once.
- `editorial` is the only place returning the text. Reading it before an accepted submission stamps `helped_at`;
  reviewers (`courses.edit`) are not stamped.
- `giveUp` needs 3 attempts, counted from `coding_problem_submissions`, never from the client.
- `xpAfterHints` caps the total hint penalty at 50%.
