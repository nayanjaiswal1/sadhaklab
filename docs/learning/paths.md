# Learning paths

A path is an ordered list of items with progress. Hand-made (system lists such as NeetCode 150, or your own) or
**generated** from a goal by the AI; a generated path is just a path with `goal_description` and `mode` set. All share
one progress model (`user_topics`, see [topic-state.md](topic-state.md)), notes, stars and spaced revision.

## Where it lives

- Backend `internal/paths` (also buddies, today, daily log, cohort, start date, reminders), `internal/leetcode`,
  `internal/topics`.
- Frontend `app/(app)/paths`, `components/paths`, `lib/paths`, vendored grid `vendor/notion-table`.
- Guest and public behaviour: [public-paths.md](public-paths.md).

## Rules

### Identity and progress

- `paths.TopicTag(title, url)` mints the key: LeetCode slug from the URL, else the title slug, never random, so custom
  lists share progress with system lists. Generated items use `rm:<item id>` so forks never share progress.
- Progress is keyed by topic, not item: done on one sheet (or via lab, lesson, MCP, LeetCode import, notebook) is done
  everywhere. Sheet reset (`POST /api/paths/{id}/progress/reset`) wipes only problems on no other tracked sheet.
- Path notes are the topic's `note` block in `concept_sections`; the API takes TipTap JSON (max 100 KB) and stores
  markdown.
- `item_count` counts every item (reviews and mocks too), so UI says "items". Ring, Insights and cards all use
  `percentOf` (rounded down).

### Access

- Everything is gated on `content.paths`; generate and regenerate also need `practice.use`. `GET /api/paths/discover`
  and `/catalog` are unauthenticated; `GET /api/paths/{slug}/items` is optional-auth.
- Visibility is `canViewSQL` (`repo.go`): system lists, own/subscribed, published `is_public`, or creator shares an
  active org. Everyone else gets 404, so a leaked slug grants nothing cross-org. Preview and Subscribe share it (HTTP
  and MCP).
- Anonymous callers read published paths only. Regenerate and replan answer 404 (not 403) to non-owners.
- System lists (`is_system`) can be subscribed or forked, never edited.

### Create, subscribe, fork

- Subscribe keeps following the owner's edits (read-only for you); fork is your own snapshot. Progress is always yours.
  Forking a hand-made list again returns your existing copy.
- `POST /api/paths` guards near-duplicates: without `force_new`, a title with trigram similarity >= 0.6 to your own
  path returns that path with 200, `created: false` and `similar_paths`. The web UI always sends `force_new`; the guard
  exists for MCP `create_path`.

### Combine

Union of the selected paths, deduped by `topic_tag` (first occurrence wins for title, category, difficulty, url), a
snapshot recorded in `source_path_ids`. Generated paths cannot be combined.

## Revision schedule

- Per user and path: `user_paths.revision_intervals`, 1-10 steps of 1-365 days, default `[1,3,5,7]`. Each step is the
  wait after the previous milestone actually happened. After the last step the problem is complete and further reviews
  are refused (409).
- History is `completions`; `user_topics.review_count` is its count, `revision_at` the next due.
- Un-checking keeps `solved_at`, history and the no-revision flag and only drops the due date. Solving again resumes;
  only a never-solved problem starts fresh. Reset endpoints clear history.
- A review date is today or earlier and not before the previous milestone (422); days compare in UTC. The `solved_at`
  op moves the solve day, not into the future or past the first review.
- Changing the schedule re-dates every solved problem's next review in that path and keeps reviews already made.
- `no_revision` (solved only) removes the due date, keeps history, refuses reviews; turning it off resumes.
- Code: `schedule.go` (pure rules), `revision.go`, `frontend/lib/paths/revision.ts`, `check-state.ts` (the one place
  for checkbox click behaviour: solve, un-solve, or log today's due review).

## Flow: saving progress

- All status, star and revision clicks go through one per-page queue (`ProgressSyncProvider`, `lib/paths/save-queue.ts`):
  500 ms debounce (3 s max), then one `POST /api/progress/bulk`, in order, one at a time. Only repeats of plain values
  (star, no revision, due date) collapse; status and revision ops depend on prior state and are kept as clicked.
- Bulk is all-or-nothing in one transaction; limits 100 problems, 50 ops each, 300 ops total. On rejection the client
  drops queued changes and shows saved state.
- `lib/paths/progress-ops.ts` (`applyOps`) predicts the result optimistically. Keep it in sync with
  `backend/internal/paths/revision.go`.

## Views

`?view=list|table|notes|insights|analytics`. Only list/table and grouping (`?group=`) are saved
(`user_path_preferences`); resolution is URL, saved preference, then list with no grouping. Notes editors mount lazily
(system paths have hundreds of items).

## Generated paths

- Items carry `group_path` (`[]`, `[phase]`, `[phase, milestone]`); group metadata is in `paths.group_meta` keyed by the
  path joined with `/` (a `/` in a title becomes `-`, repeats get ` (2)`).
- `resource_type`/`resource_id` link to catalog content; title and slug are resolved at read time, never stored.
- `mode` is `generated`, or `defined` once the owner edits items (or it is a fork).
- `status`: `generating` -> `active` or `failed` -> `completed`/`archived`. `completed` is derived on every progress
  write, in the same transaction; the owner only sets `active`/`archived`.
- Job `roadmap_generate`: one AI call, tree persisted in one transaction guarded by `status = 'generating'` (retries are
  skipped). The old tree stays until the new one is stored; regenerate replaces it and its progress.
- Cap: 3 generations (generate + regenerate) per user per 24 h, counted from the jobs table.
- Forking a published one copies items with new `rm:` tags and re-matches catalog links for the caller's org
  (`RematchForOrg`), because catalogs are org-scoped. Unpublished catalog titles are hidden from non-owners.
- Matching (`matcher.go`): trigram >= 0.3. Course: published and (public or own org); lab: published, own org;
  `dsa_problem`: active coding question, own org; `project`, `reading`, `quiz` never match. Below threshold or without
  an org stays unlinked. The AI never supplies URLs or resource names.
- Replan (no AI): behind = `expected_pct - progress_pct > 15` (`pace.go`). Re-spreads remaining weeks (pace at least
  120 min/week, timeframe 1-104) over unfinished phases; items and progress untouched; 409 if on pace.

## LeetCode sync

- Settings -> Integrations. `GET/PUT/DELETE /api/leetcode`, `POST /api/leetcode/sync`, `/import`.
- Sync reads public recent accepted solves (LeetCode caps at 20). Full import takes a pasted `LEETCODE_SESSION` cookie
  once and returns all solved (undated).
- `paths.MarkSolved` only touches `new`/`learning` topics, so imports never downgrade progress. Solves within 7 days get
  the default schedule; older or undated ones are `no_revision` to avoid flooding the queue.
- Cron `leetcode.sync` hourly syncs accounts older than 6 h.
- Security: fixed host, `netguard`, no redirects, size and time limits; upstream slugs are re-validated; the cookie must
  be bare JWT characters, is used once and never stored or logged; per-user rate limit on link/sync/import.

## Not built

Per-path sharing controls, visibility levels, subscriber count.
