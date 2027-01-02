# Subject notebook

A subject (Django, English, DSA) holds one page per concept with its notes, mistakes, cards, attempts and questions. A
covered concept is merged, never stored twice.

## Where it lives

- Subject = `cluster_key`, concept = `concept_key` (`user_concept_state`); there is no concept table.
- `backend/internal/knowledge`, `mistakes`, `timeline`, `topics`; UI `/learning/subjects/[subject]/[concept]`.
- Jobs: `knowledge.patterns` (weekly), `mistake_labels_backfill`.

## Rules

- Notes are `concept_sections` (kinds explanation, example, gotcha, qa, problem, session, note). Unique
  `(user_id, concept_key, fingerprint)`; near-duplicate bodies are skipped under a per-concept advisory lock.
- MCP `record_knowledge` snaps a new concept to an existing one; REST `POST /api/concepts/{key}/sections` is exact.
- MCP `get_learning_context(topic)` returns covered section titles, gaps and due revisions: read before write.
- `mistakes/snap.go` snaps a `log_mistake` category to an existing label (trigram 0.6) to stop label drift; the
  backfill keeps the original in `meta.category_original`.
- `create_path` returns a similar existing path instead of duplicating ([paths.md](paths.md) "Create, subscribe, fork").
- `GET /api/timeline` / MCP `get_timeline` return one capped feed (about 1,200 tokens); sections and attempts only for
  users with `knowledge_memory`.
- `knowledge.patterns` is SQL only and overwrites `user_learning_patterns` (safe to rerun): over 28 days, repeated
  `err_sig` per concept, concepts missed in 3+ sessions, subjects idle 7-90 days. `knowledge.CleanSig` drops values that
  are not error signatures (such as instructions to the assistant) on write and on read.
- A topic is shared with paths: see [topic-state.md](topic-state.md).

## Not built

- Path-item revisions in the timeline.
- Per-call MCP history: tool calls are logged (`mcpconnect: tool call`), not stored in a table.
