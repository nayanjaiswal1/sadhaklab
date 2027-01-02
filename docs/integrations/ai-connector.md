# AI Connector (MCP)

A student connects their own Claude or ChatGPT to MindForge as a remote MCP server: read courses, save lesson notes,
record what they learned, manage paths, calendar, journal and habits. The AI is the student's client, so the connector
makes no chat-model calls of its own (`analyze_jd`, practice grading and embeddings do use the platform's providers).

## Where it lives

- `backend/internal/mcpconnect/`: OAuth 2.1 server, `POST /mcp`, tools (`toolset.go` publishes, `tools*.go` implement),
  action log and revert, `related.go` (duplicates). `/mcp/public` is the read-only public-roadmap server
  (`public.go`, see [public-paths.md](../learning/public-paths.md)).
- Frontend: `app/(app)/settings/integrations/` (connector URL `{BACKEND_URL}/mcp`, disconnect), `authorize/` (consent
  screen), `activity/` (action log and revert). `components/courses/lesson-notes.tsx` is the manual side of the notes.
- Lesson notes and "Reflect" entries are `learning_annotations` rows (`annotation_type` `note` / `reflection`).
  Auth codes and access tokens are `auth_tokens` rows; connections are `mcp_connections`.

## Rules

- Opt-in per user: nothing connects until the student completes the consent screen. An org can turn the connector off
  (`org_settings.ai_connector.enabled`, default on), checked on every request.
- Every scope reads or writes only the connecting student's own data. User and org come from the token, never from a
  client-supplied id. A connection stops working when the user or their org membership is not active.
- PKCE `S256` only, no client secret (public clients). `redirect_uri` is checked against the client's registration on
  authorize, approve and token, to close the open redirect.
- Tokens are stored as SHA-256 hashes. Access 1h; refresh 30d, rotated on every use. The previous refresh token is
  accepted only while the connection has not been used since the rotation; after that, presenting it revokes the
  connection as leaked.
- Disconnect (or `POST /oauth/revoke`) takes effect at once, for the access token too.
- OAuth, discovery and `/mcp` responses are bare JSON, never the `{"data": ...}` app envelope.
- No MCP SDK: JSON-RPC is hand-rolled and stateless (bearer token on each call, no session).
- `tools/list` publishes four tools to keep context small: `get_learning_context` once, `get` (`action` picks the
  read; `help` returns an action's full schema), `apply` (all writes as `ops [{op, args}]`, 1 to 50, in order, each
  checked on its own scope, permission and feature; not atomic across ops, a failure reports how many applied) and
  `delete` (needs `confirm=true`).
- The operation name is what the action log records and reverts by.
- Wiki writing and the system-design whiteboard are web-only; the old scopes `wiki:write` and `system_design:manage`
  are ignored in an authorization request.
- The table below is parsed by `tools_doc_test.go`: each row must start with tool, scope, permission (and operation).

## Tools

| Tool (action) | Scope | Permission | Delegates to (operation name in the action log) |
|---|---|---|---|
| `get_learning_context` | `courses:read` | any active member | `knowledge.Service.Context` — with `knowledge_memory` on, a 3-5 target session plan (hard cap 1,200 tokens, `since` etag returns `{nc:1}`, `vet_questions` flags repeats); plus `patterns:{recurring_errors,repeat_misses,idle_subjects}` (weekly snapshot, at most 3 per list, omitted when empty, dropped first when over the cap; see `GET /api/knowledge/patterns`); otherwise, or for a learner with no points and no arguments, `courses.Service.GetLearningContext` — enrolled courses + progress and recent reflections |
| `get` `help` | `courses:read` | any active member | `describe_action`: the full argument schema of one `get`, `apply` or `delete` action, so `tools/list` can stay a one-line-per-action index |
| `get` `questions_overview` | `signals:write` | `practice.use` | `get_questions_overview`: `qbank.Service.Overview` — totals, readiness, weak/due counts, per-concept mastery, top 5 to revise next |
| `get` `questions` | `signals:write` | `practice.use` | `list_questions`: `qbank.Service.List` — filter by q/concept/state/importance, most important and weakest first |
| `get` `question` | `signals:write` | `practice.use` | `get_question`: `qbank.Service.Detail` — answer, takeaways, notes, point status and level, attempts, related questions |
| `get` `jd` | `signals:write` | `practice.use` | `get_jd_analysis`: `qbank.Service.Analyses` / `qbank.Service.Analysis` — JD readiness, coverage, gaps, mapped questions |
| `get` `notebook` | `signals:write` | `practice.use` | `get_notebook`: `knowledge.Service.Notebook` — every point in one read, subject → concept → [r, label, status] |
| `get` `revisions_due` | `signals:write` | `content.srs` | `get_due_revisions`: `{mistake_cards, path_items, total, next_offset}` from `srs.Repo.GetDueCardsBySource` and `paths.Repo.DueRevisions`, one `limit` (1-100, default 20) / `offset` window over mistake cards then path items; optional `path_id` |
| `get` `mistakes` | `signals:write` | `practice.use` | `get_mistake_history`: `mistakes.Repo.List` — newest first, optional category/context_tag/topic_tag filter; `summary=true` returns `mistakes.Repo.Summary` (per-category counts and trend) instead; `point_ref` narrows to one knowledge point, `compact=true` returns short rows; paged `{items, next_offset}` with `limit` (1-100, default 20) and `offset` |
| `get` `courses` | `courses:read` | any active member | `list_my_courses`: `courses.Repo.GetMyEnrollments` |
| `get` `lesson` | `courses:read` | any active member | `get_lesson`: `courses.Service.GetModuleContent` |
| `get` `lesson_note` | `notes:write` | any active member | `get_my_lesson_note`: `courses.Service.GetMyLessonNote` |
| `get` `next_topic` | `courses:read` | any active member | `get_next_topic`: `courses.Service.GetNextTopic` — continue the latest started, unfinished course, else an enrolled course not yet opened, else the best-ranked new course (interests, difficulty step, rating); optional `skip_course_ids` |
| `get` `paths` | `paths:manage` | `content.paths` | `list_paths`: `paths.Repo.ListUserPaths` — the connection's tab bar (owned + subscribed), with per-path solved counts; `public=true` returns `paths.Repo.ListPublicPaths`, the system-seeded catalog (Striver's A2Z, NeetCode 150, Blind 75, Grind 169) |
| `get` `path_preview` | `paths:manage` | `content.paths` | `get_path_preview`: `paths.Repo.GetPathPreview` — metadata by slug, plus whether the connection already tracks it |
| `get` `path_items` | `paths:manage` | `content.paths` | `get_path_items`: `paths.Repo.GetPathBySlug` + `UserHasAccess` + `ListItemsWithProgress` — same access check `GetPathItems` enforces |
| `get` `today` | `paths:manage` | `content.paths` | `get_today_plan`: `paths.TodayPlan` — today's items and carried-over items per tracked day-by-day path, in the user's timezone |
| `get` `buddies` | `paths:manage` | `content.paths` | `get_buddy_progress`: `paths.Buddies.Progress` — accepted study buddies' progress on one path; notes only if that buddy opted in |
| `get` `path_settings` | `paths:manage` | `content.paths` | `get_path_settings`: `paths.Repo.GetPathSettings` — the connection's per-path revision schedule (`revision_intervals`) |
| `get` `calendar` | `calendar:manage` | any active member | `list_calendar_events`: `calendar.Service.ListRange` |
| `get` `timeline` | `calendar:manage` | any active member | `get_timeline`: `timeline.Service.Get` — compact feed (default last 7 / next 14 days, hard cap 1,200 tokens, `truncated` flag): calendar events with `kind`/`status`/`company`/`round`, due revisions, recent notebook sections and concept attempts, oldest first; optional `from`, `to`, `kind`. Same data as `GET /api/timeline` |
| `get` `journal` | `journal:manage` | `content.entries` | `list_journal_entries`: `entries.Repo.ListEntries` — the connection's own learning journal, newest day first, optional category/search filter; `similar_title` instead runs `FindSimilarEntries` to check for a near-duplicate before logging |
| `get` `habits` | `habits:manage` | any active member | `list_habits`: `habit.Service.MonthView` — the connection's own habits plus every completion for one month, `month` defaults to the current one |
| `get` `prep_plan` | `interview_prep:manage` | `practice.use` | `get_interview_prep_plan`: `interviewprep.Service.ListPlans` (no `plan_id`), `GetPlan` (plan + rounds, but not a conceptual/behavioral round's question text, see the `round` action) or `GetReport` (`report=true`, readiness report) |
| `get` `prep_round` | `interview_prep:manage` | `practice.use` | `get_interview_prep_round`: `interviewprep.Service.GetRoundSession` → `practice.Service.GetSession` — every plan's round 1 (conceptual or behavioral) is a practice session; this is the only way to read its actual question text/answers/AI feedback, since the `plan` action only returns the opaque `practice_session_id` |
| `get` `wiki_spaces` | `wiki:read` | `content.wiki` or project-workspace member | `get_wiki_space`: `wiki.Service.ListSpaces` (no `slug`) or `GetSpace` (with `slug` — metadata plus the nested page tree, titles/slugs only) |
| `get` `wiki_search` | `wiki:read` | `content.wiki` or project-workspace member | `search_wiki`: `wiki.Service.Search` — full-text over published pages, optional space filter|
| `get` `wiki_page` | `wiki:read` | `content.wiki` or project-workspace member | `get_wiki_page`: `wiki.Service.GetPageOKF` — the page as an OKF markdown document |
| `get` `wiki_graph` | `wiki:read` | `content.wiki` or project-workspace member | `get_wiki_knowledge_graph`: `wiki.Service.GetSpace` + `GetPageOKF` per page — nodes are pages, edges are in-space markdown links |
| `apply` `attempt` | `signals:write` | `practice.use` | `record_question_attempt`: `qbank.Service.Attempt` — Claude's score (required); written to concept_attempts in the same transaction via `knowledge.Service.RecordTx` |
| `apply` `question` | `signals:write` | `practice.use` | `save_question`: `qbank.Service.Save` (deduped by fingerprint + trigram title match; a match is enriched, not duplicated; a new one is linked to a knowledge point via `knowledge.Service.LinkPoint`) or `qbank.Service.Update` with question_id |
| `apply` `analyze_jd` | `signals:write` | `practice.use` | `analyze_jd`: `qbank.Service.AnalyzeJD` — maps a JD onto the student's questions, creates only missing ones; 5/day; needs `practice_ai` |
| `apply` `organize` | `signals:write` | `practice.use` | `organize_notebook`: `knowledge.Service.Organize` — move or relabel up to 500 points in one transaction; history, schedule and questions follow |
| `apply` `knowledge` | `signals:write` | `content.srs` | `record_knowledge`: `knowledge.Service.RecordBatch` — up to 20 `{c,label,outcome,level,...}` items per call, idempotent on `idem_key` (`undo=true` reverts), 30 calls/min per user, 5,000 new points/day. `subject` (call-wide or per item) is required when a concept is new; a concept keeps the subject it has, and key-like names (`javascript.promise`) or a subject repeating the concept are rejected. Code outside a fenced block is rejected. Optional `concept`, `sections[{kind,title,body}]` (up to 10, `kind` explanation/example/gotcha/qa/problem/session) go to `knowledge.Service.AddSections`: the concept is snapped to the learner's existing one (trigram, 0.6), only sections whose body is new are inserted in one transaction into `concept_sections` (exact and near-duplicate bodies are skipped) and `sections:{c,subject,covered,added,skipped_duplicates}` comes back; sections are not undone by `undo`. `get_learning_context` with `topic` returns `topic:{c,sec,lm}` (section titles and last live miss) so the client writes only the delta; `apply` only: `done:[{topic_tag,path_id}]` on the op also marks those path items done (through `update_problem_progress`, so the paths scope and permission apply; `undo` does not reopen them); gated by the `knowledge_memory` feature flag |
| `apply` `learner` | `signals:write` | `content.srs` | `save_learner_notes`: `knowledge.Service.SetLearnerNotes` — replaces the learner's notes (max 8, 160 characters each) in `user_learning_patterns.notes`; the patterns job never touches them. `get_learning_context` returns them as `learner.notes` beside `learner.behavior` and rule-derived `learner.insights` (`knowledge.Service.Learner`, measured live over 28 days from `concept_attempts`: `active_days`, `peak_hour`, `avg_session_min`, `hit_rate`, `hit_rate_7d`, `top_err`); `GET /api/knowledge/learner` returns the same for the My learning "How you learn" card; `get_learning_context` also returns `today_plan` (the followed paths' day items with `section`) so a session resumes where the path left off; gated by the `knowledge_memory` feature flag |
| `apply` `mistake` | `signals:write` | `practice.use` | `log_mistake`: `mistakes.Service.LogMistakes` — one call logs up to 20 mistakes atomically (`mistakes[]`), each `category` snapped to the learner's existing label (`mistakes.SnapCategory`: case/punctuation, trigram, or a one-word label inside the other, so `Grammar`/`English grammar` become `grammar`; the `mistakes.labels_backfill` job merges old rows once), optional `topic_tag` links them to a path item (revert: `mistakes.Repo.Delete` per created id) |
| `apply` `link_concept` | `signals:write` | any active member | `link_concept`: `knowledge.Service.LinkConcept`: links a module, question, annotation or path item (`ref_type`, `ref_id`) to a concept (snapped onto an existing one); idempotent |
| `apply` `revision_result` | `signals:write` | `content.srs` | `mark_revision_result`: `srs.ReviewCard` — SM-2 reschedule from a correct/wrong flag |
| `apply` `problem_progress` | `paths:manage` | `content.paths` | `update_problem_progress`: `paths.Repo.PatchProgress` — the one progress tool: optional `status`, `notes_markdown`, `revision_at`, `reviewed`(+`reviewed_at`), `starred` in one transaction, keyed by `topic_tag`, shared across every path containing it; `path_id` resolves the revision schedule when marking `done` |
| `apply` `lesson_note` | `notes:write` | any active member | `save_my_lesson_note`: `courses.Service.SaveLessonNote` (source="ai") |
| `apply` `understanding` | `signals:write` | any active member | `log_understanding`: `courses.Service.LogUnderstanding` → `lesson_reflections` (source="ai") |
| `apply` `path_create` | `paths:manage` | `content.paths` | `create_path`: `paths.Repo.CreatePathUnique` — if one of the caller's own paths has a title with pg_trgm similarity >= 0.6, nothing is created: the result is that path with `created=false` and `similar_paths`, and the AI should use `save_path_items` / `save_path` `update`; `force_new=true` overrides (see "Duplicate detection"). A blocked call is not revertible |
| `apply` `path_update` | `paths:manage` | `content.paths` | `update_path`: `paths.Repo.UpdatePath` — ownership checked via `IsOwner` first, same as the HTTP handler |
| `apply` `path_combine` | `paths:manage` | `content.paths` | `combine_paths`: `paths.Repo.CombinePaths` — every source path id is access-checked first; the new path is a snapshot, not linked back to its sources |
| `apply` `path_subscribe` | `paths:manage` | `content.paths` | `set_path_subscription`: `paths.Repo.Subscribe` / `Unsubscribe` per the `subscribed` flag; revert restores the prior state |
| `apply` `path_settings` | `paths:manage` | `content.paths` | `update_path_settings`: `paths.Repo.UpsertPathSettings` |
| `apply` `path_items_add` | `paths:manage` | `content.paths` | `add_path_items`: duplicate check (see "Duplicate detection"), then `paths.Repo.AddItems`; a duplicate fails the call and adds nothing unless `allow_duplicate=true` |
| `apply` `path_items_update` | `paths:manage` | `content.paths` | `update_path_items`: `paths.Repo.UpdateItems` |
| `apply` `calendar_event` | `calendar:manage` | any active member | `save_calendar_event`: `calendar.Service.CreateEvent` (no `event_id`) or `GetEvent` + `UpdateEvent` (with `event_id`; merges patch onto the current row — a bare partial struct would silently wipe `batch_id`/`course_id`/`entity_type` etc., since `Repo.Update` overwrites every column it touches) |
| `apply` `journal` | `journal:manage` | `content.entries` | `save_journal_entry`: `entries.Repo.CreateEntry` (no `entry_id`; revert deletes it) or `UpdateEntry` (with `entry_id`; revert restores the before-state), then, on create, `FindSimilarEntries` — the response's `similar_entries` surfaces a likely-duplicate topic without blocking or merging the new entry; `related` lists look-alikes elsewhere, each with `match` (see "Duplicate detection") |
| `apply` `study_day` | `journal:manage` | `content.entries` | `log_study_day`: `entries.Repo.FindPathDayEntry` + create/append — one study-log entry per path day, linked by `path_id` |
| `apply` `habit` | `habits:manage` | any active member | `save_habit`: `habit.Service.Create` (no `habit_id`; revert deletes it) or `Get` + `Update` (with `habit_id`; color/icon/tags only, the only attributes changeable after creation; revert restores them) |
| `apply` `habit_check` | `habits:manage` | any active member | `set_habit_completion`: `habit.Service.SetCompletion` — checks off one period, capped at `target_count` for an "any N times a week" habit |
| `apply` `prep_answer` | `interview_prep:manage` | `practice.use` | `submit_interview_prep_round_answer`: `interviewprep.Service.SubmitRoundAnswer` → `practice.Service.SubmitAnswer` |
| `apply` `prep_code` | `interview_prep:manage` | `practice.use` | `submit_interview_prep_coding_item`: `interviewprep.Service.SubmitCodingItem` — round 2 (technical targeted plans only) |
| `delete` `calendar_event` | `calendar:manage` | any active member | `delete_calendar_event`: `calendar.Service.DeleteEvent` |
| `delete` `journal_entry` | `journal:manage` | `content.entries` | `delete_journal_entry`: `entries.Repo.DeleteEntry` |
| `delete` `habit` | `habits:manage` | any active member | `delete_habit`: `habit.Service.Delete` |
| `delete` `habit_check` | `habits:manage` | any active member | `clear_habit_completion`: `habit.Service.ClearCompletion` |
| `delete` `path` | `paths:manage` | `content.paths` | `delete_path`: `paths.Repo.DeletePath` — cascades to the path's items and every subscriber's `user_paths` row |
| `delete` `path_items` | `paths:manage` | `content.paths` | `delete_path_items`: `paths.Repo.DeleteItems` |

### Permission gate (RBAC)

A scope is what the student granted; it never widens what their role allows. Each tool declares `Permission` (the code
that gates its REST equivalent) next to its registration, and `Router.toolPermitted` checks it for `tools/call` and
`tools/list`, against `authz.Service.GetEffectivePermissions` in the token's org. A denied call fails before any
handler, before-state capture or log write; `tools/list` offers only what the caller may run.

| Tools (by scope) | Permission | REST equivalent gate |
|---|---|---|
| `courses:read`, `notes:write`, `apply` `understanding` | any active member | learner course routes (`/api/enrollments/me`, `/api/modules/{id}`, notes, reflection) have no code |
| `calendar:manage` | any active member | `/api/calendar/events` and `/api/timeline` have no code |
| `habits:manage` | any active member | `/api/habits` has no code |
| `log_mistake`, `get_mistake_history` | `practice.use` | `/api/mistakes*` |
| `get_due_revisions`, `mark_revision_result` | `content.srs` | `/api/srs/*` |
| `interview_prep:manage` | `practice.use` | `/api/interview-prep*` |
| `paths:manage` | `content.paths` | `/api/paths*`, `/api/user/paths`, `/api/progress/*` |
| `journal:manage` | `content.entries` | `/api/entries*` |
| `record_knowledge` | `content.srs` | `/api/srs/*`; also hidden from `tools/list` and refused when the `knowledge_memory` flag is off (on by default; an org can switch it off) |
| `wiki:read` | `content.wiki`, or membership of any project workspace in the org | `requireWikiOrProjectAccess` (shared `wiki.IsProjectMember`); the per-space ACL still applies inside each tool |

- `permActiveMember` means any active member. An empty `Permission` is denied, and `TestToolPermissionsAreLiveCodes`
  fails on a code missing from `permissions`. Tests: `permissions_db_test.go`.
- Feature flags also hide and refuse tools: `interview_prep:manage` needs `interview_prep`, `wiki:read` needs `wiki`,
  `knowledge`/`learner`/`link_concept` need `knowledge_memory`, `analyze_jd` needs `practice_ai`.

### `interview_prep:manage` — one combined scope, no revert on generation

One scope for read and write, as for `calendar:manage`. New plans cannot be created (neither in the app nor through
MCP). The two submit tools have no `Revert`: AI grading, and for coding items code execution, has already run.

### `paths:manage` — the problem-path tracker, one scope like `calendar:manage`

Covers `internal/paths`, see [paths.md](../learning/paths.md). Check `paths.Repo.IsOwner` / `UserHasAccess` before any
write or cross-path read, as the HTTP handlers do. Path items are edited in batches of 1 to 100, all or nothing; there
is no reorder. Reverting `delete_path_items` re-adds items under their old `topic_tag`, so progress and notes
reattach. Excel import (`POST /api/paths/import/excel`) has no tool: it is a multipart upload.

### `journal:manage` — the personal learning journal, one scope like `paths:manage`

Covers `internal/entries`, see [learning-journal.md](../learning/learning-journal.md). Ownership is in the repo's
`WHERE ... user_id` clause. No dedicated AI endpoint: the client's own reasoning is the only AI.

### `habits:manage` — the habit tracker, one scope like `journal:manage`

Covers `internal/habit`. Habit completion tools revert by restoring the period's previous completion
(`habit.Service.RestoreCompletion`).

## Duplicate detection

`add_path_items` and `save_journal_entry` (create) compare the new text with the student's own path items, enrolled
lessons and journal entries (`related.go`). A source is read only when the connection holds its scope.

- Always: pg_trgm title similarity > 0.3, reported as `match: "related"`.
- With `EMBED_BASE_URL` set: title plus the first 500 characters of the body are embedded, cosine compared in Go.
  `duplicate` = cosine >= `EMBED_DUP_THRESHOLD`, or title similarity >= 0.6 with cosine >= `EMBED_RELATED_THRESHOLD`;
  otherwise `related` from `EMBED_RELATED_THRESHOLD`. An embedder error falls back to trigram and never fails the tool.
- `add_path_items` checks before writing: a `duplicate` fails the call and adds nothing unless `allow_duplicate=true`.
  `save_journal_entry` never blocks.
- `create_path` and `POST /api/paths` share `paths.Repo.CreatePathUnique`: title similarity >= 0.6 to one of the
  caller's paths returns that path (`created=false`) and `similar_paths` instead of inserting; `force_new` skips it.
  The slug's random suffix means slug uniqueness never catches repeats. `scripts/similar-paths-report.sql` lists
  existing near-duplicates (read-only).
- Vectors are cached in `content_embeddings` (`real[]`, no pgvector) by source and model, refreshed when the content
  hash changes: up to 100 rows per call over the caller's newest 2000. Titles and body snippets leave for the
  configured embedding endpoint.

## Data, privacy and limits

- Only writing and deleting operations are logged (`audit_logs`: full arguments, which reverts read, and before/after
  state); reads (`get_learning_context`, every `get` action) write no row.
- Retention (`retention.purge`): action log `RETENTION_MCP_ACTION_DAYS` (180), revoked or expired connections
  `RETENTION_MCP_CONNECTION_DAYS` (90), expired codes and access tokens, orphaned embeddings.
- Connect and revoke write `mcp_connected` / `mcp_revoked` to `auth_events`. Account erasure deletes connections and
  action history; `mcp_connections` is left out of the data export because it holds token hashes.
- Rate limits: `/oauth/register` per IP (`OAUTH_REGISTER_RATE_LIMIT_*`, 10/h); other `/oauth/*` share the public
  per-IP bucket (`PUBLIC_RATE_LIMIT_*`); `/mcp` gets 10x that per IP and 1x per connection; `/mcp/public` has its own.
