# Coding contests

Timed, ranked coding contests built from an org's course coding problems.

## Where it lives
- `backend/internal/codingpractice/contest*.go`, pages `/contests...`, `/api/contests...`.
- Job `contests.finalize` (every minute). Permissions `contests.manage` (organise), `practice.use` (take part).

## Rules
- Draft contests are visible only to organisers. The creator cannot compete in their own contest.
- Phases: upcoming (register; organiser may edit/delete; problem titles hidden), running (registered learners run and
  submit; late registration only if `late_join`), ended (problems and final board public, submissions refused).
- No edit once a published contest starts; no delete once running or ended.
- The submit time is captured before judging, so a slow judge cannot push a submission past the end.
- Contest submissions live in `contest_submissions` and never touch course progress, practice streaks or XP.
- With `freeze_minutes > 0`, learners see the board as of `ends_at - freeze` while running; organisers see it live.
- Finalise grants badge and 500 XP (dedupe `contest:<id>`) to rank 1 with at least one solve, then writes
  `contest_results` and `finalized_at` in one transaction. Rewards come first and are idempotent, so a crash between
  the two only repeats harmless work.

## Data
- `icpc` (default): most solved; ties by penalty = minute of first accept + 20 per wrong attempt before it, solved
  problems only; compile errors and post-solve attempts add nothing.
- `points`: sum of solved points; ties to the earlier last accepted submission.
- Rows tying on both keys share a rank. Board shows top 100 plus the viewer.
- Limits: duration at most 14 days, at most 26 problems, 1-10000 points each.

## Limits and open problems
- ponytail: the board is ranked in memory from every attempt on each request; cache it in Redis if contests pass a few
  thousand submissions.
- The board refreshes on page load only. Copying is flagged by [code similarity](code-similarity.md).
