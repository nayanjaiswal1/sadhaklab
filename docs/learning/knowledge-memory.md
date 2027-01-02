# Knowledge memory

Per-user record of what a learner knows, so known material is not asked again, misses are followed up and fixed
mistakes stay fixed in every channel. No server model calls.

## Where it lives
- `backend/internal/knowledge` (`rules.go` pure rules, `repo.go`, `service.go`, `batch.go`, `context.go`).
- Tables `concept_attempts` (append-only ledger, source of truth), `user_concept_state` (cache), SRS items of subject
  type `point`.
- Feature flag `knowledge_memory` (404 when off), permission `practice.PermUse`.
- Writers: `practice`, `interviewprep`, `qbank`, `mistakes`, MCP, job `knowledge.backfill`.
- Readers: MCP `get_learning_context`, `digest`, `mistakes`, notebook pages.
- `/api/knowledge/...`, `/api/concepts...`; metrics in `internal/metrics`.

## Rules
- User-scoped: follows the person across orgs. `org_id` is audit only; org admins get no view.
- State is always rebuilt from the ledger by folding in `occurred_at` order, skipping voided rows, under an advisory
  lock, so concurrent clients converge.
- `(user_id, idem_key, concept_key, point_key)` is unique, so retries are safe. Undo voids and recomputes.
- `taught` never counts toward mastery: level 0, recall check in 1 day.
- Question and answer text is never stored, only a fingerprint and an error signature (<= 120 chars). With AI consent
  off, in-app writers record score-derived outcomes only.
- Repeated questions are warned, not rejected.
- The server picks what to ask; the client gets a small plan, never the history.
- Attempts also set `user_topics.status` (`topics.SyncFromPoints`, see [topic state](topic-state.md)).
- Caps: 20 items per record call, 30 calls per minute, 5000 new points per user per day. PATCH: up to 100 edits in one
  transaction (`reset`, `known`, `suppress`, `relabel`, `merge`).

## Data
- A point is a key point under a concept. New labels snap to an existing one by trigram similarity >= 0.6 in the same
  concept.
- Quality from score: <40 = 0, <70 = 1, <90 = 2, else 3. Level 0-4 (recall, explain, apply, debug, tradeoff):
  a hit at quality >= 2 on a question at the current level or higher goes up one; quality 0 goes down one.
- Status: `new`, `learning`, `gap`, `stuck` (3rd consecutive miss), `taught`, `fixed`, `mastered`, `known` (re-checked
  after 90d), `suppressed` (never asked).
- `mastered`: level 4, hits from 2+ sessions, source weight sum >= 2.5 (in-app 1.0, mcp 0.8, other 0.5), interval
  >= 21d. Heavy overdue drops it to `learning` without resetting level.
- `fixed`: answered at quality >= 2 at a higher level than the failed attempt. A later miss reopens it.
- `occurred_at` is clamped to [recorded - 24h, recorded].
- Preferences `user_profiles.learning`: `daily_review_cap` 20, `session_targets` 5, `max_consecutive_fails` 2,
  `returning_after_days` 60 (returning mode adds cluster summaries).
- Context is capped at 1200 estimated tokens (bytes/3.5). Drop order in `Context.fit`: patterns and behaviour detail,
  rollups, signatures, extra clusters, extra topic sections, then targets (cursor in `next`). `since=<etag>` unchanged
  returns `{nc:1}`.

## Limits and open problems
- ponytail: importance and goal date are not wired (a point has no path), so rank is overdueness plus a gap/stuck bonus.
- ponytail: the fold is bounded at about 100 rows per point; add checkpoints if exceeded.
- The daily review count cuts days in UTC.
- Label quality depends on the AI client; merge is the manual fix. Grader honesty can be down-weighted, not verified.
- Advisory-lock hash collisions only over-serialise.
