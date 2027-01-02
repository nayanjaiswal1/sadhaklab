# Recent code notes

Reasons from Go, TypeScript and e2e files, keyed by full path.

## backend/cmd/coursegen/blocks_verify.go
- A failed recipe is run once more, because timing checks flake when the host is busy.

## backend/internal/clienterrors/handler.go
- `pageLink`: the route comes from the browser, so only a same-site path is followed. A route with a scrubbed `:id` has no page to open.

## backend/internal/courses/handler.go
- `maxPriceCents` keeps `price_cents` far from int4 overflow.

## backend/internal/jobs/handlers/labs.go
- Only rows that an expiry update really moved are killed, snapshotted and billed; rows that lost the race are skipped.
- `reapStuckProvisioning` kills the sandbox first: if that fails the row stays `provisioning` and the next tick retries, so the pod cannot leak.

## backend/internal/jobs/store.go
- `Enqueue` without `RunAt` uses the database clock. Stamping this server's clock makes a job unclaimable while it runs ahead of the database.

## backend/internal/knowledge/learner.go
- `Behavior` covers only the last 28 days, so it follows the learner. `Insights` are derived on every read, so the profile helps even when the AI writes no notes.
- `SetLearnerNotes` replaces the whole list, so stale notes drop out.

## backend/internal/knowledge/note.go
- `md5` is a content fingerprint, not security.
- `genericCategories` name the kind of slip, not its subject, so they are not used as notebook titles.
- `PlaceMistake` reads the mistake's own attempt first: it says where the point lives now, even after a move.

## backend/internal/knowledge/organize.go
- A concept has one subject, so a subject change covers all its points.
- `learning_questions` follows `user_concept_state` by `ON UPDATE CASCADE`, so it is not in the list of tables to update.

## backend/internal/knowledge/restructure.go
- Concepts are sorted in the same order as in `UndoRestructure`, so two operations cannot deadlock.

## backend/internal/knowledge/restructure_db_test.go
- `_` is a LIKE wildcard: deleting `binary_search` must not delete `binary-search` SRS items.

## backend/internal/knowledge/service.go
- `checkTopicName` rejects slug paths because the name is shown to the student as it is.
- `placeConcept`: an existing concept keeps its subject; only a new one takes the caller's.

## backend/internal/lablimits/lablimits.go
- A separate package so that lint need not import labs.

## backend/internal/mcpconnect/knowledge_tools.go
- `applyDone` goes through `callOp`, so the paths scope, permission and activity log apply as for an explicit `problem_progress` op.

## backend/internal/mcpconnect/note_hygiene.go
- AI clients that bulk-imported notes once split files by size into "X (2/6)" entries, filed them under "archive" topics and dated
  them all today. These guards reject that at the MCP boundary only; the UI is not checked.
- `checkNoteDate` allows one day ahead for time zones.

## backend/internal/mcpconnect/notebook_tools.go
- ponytail: each change of a plan is its own transaction with its own undo step; use one shared transaction if partial runs cause trouble.

## backend/internal/mcpconnect/schema_args_test.go
- The action dispatcher rejects any key that is not in the advertised schema, so an argument that an op reads but does not advertise is unusable.

## backend/internal/mistakes/repo.go
- `spotSQL` names a weak spot by point, then topic, then category within its subject, so "wrong concept" does not lump unrelated topics together.

## backend/internal/paths/repo.go
- `awardSolves`: only curated (system path) topics earn XP, or a user-made topic would let one farm it.
- `ForkList` rolls its read-only transaction back early, to release the connection before `GetPath` takes another.

## backend/internal/pricing/service.go
- `safeCTAHref` allows a site path or an http(s) URL; it refuses `javascript:`, `data:` and protocol-relative links.

## backend/internal/qbank/duplicates.go
- `MergeQuestions`: an id may appear once. A row both dropped and kept, or dropped twice, makes a chained merge fold a deleted row.

## backend/internal/sessions/repo.go
- `CreateFreePackPurchase`: the per-user credit lock serialises concurrent claims, so a free pack is given once.

## e2e/eslint.config.mjs
- `no-floating-promises`: a missing await on a Playwright call is the most common cause of flaky tests.
- `expect-expect` lists page-object helpers, because they hold the assertions of multi-step checks.
- `no-skipped-test` allows `test.skip(condition, reason)`, which is how a test says that it has nothing to check here.
- `src/expected-failures.ts`: Playwright requires the `{}` pattern as a fixture's first argument even when it is unused.

## e2e/src/pages/login-page.ts
- Wait for the Turnstile response before submitting: an empty token makes the API answer 400.
- A seeded account that has not accepted the current terms lands on `/legal/accept` first.

## frontend/app/(app)/journal/page.tsx
- Kept only so that old journal links reach the notebook.

## frontend/app/(app)/learning/@modal/[...catchAll]/page.tsx
- Clears the modal slot when the user navigates on from inside it.

## frontend/app/(app)/learning/(hub)/_components/reopen-modal.tsx
- Revision and overview exist only as modals. A direct visit redirects here with `?open=`; this drops the flag and navigates softly so that the modal opens.

## frontend/app/(app)/org/create/actions.ts
- This Cookie header replaces the one `authFetchWithCookies` builds, so it must keep the device and refresh cookies.

## frontend/app/actions/logout-action.ts
- Logout must send `refresh_token`, which `authHeaders()` leaves out: the backend revokes the token it finds in this cookie.
  Without it a captured token stays valid for the whole `REFRESH_TOKEN_TTL`.

## frontend/app/platform/features/feature-view.tsx
- The search only filters the organization picker; the default organization must not depend on it.

## frontend/components/journal/journal-markdown.tsx
- Images render as links: notes can come from the AI connector, and loading a remote image could carry data out or track the reader.

## frontend/components/learning/notebook/new-page-dialog.tsx
- A folder (subject) exists only while it holds a page, so a new folder is made with its first page.

## frontend/components/learning/notebook/notebook-row-menu.tsx
- Renaming onto an existing name merges the two, so merge is a rename with a pick list.

## frontend/components/shared/date-input.tsx
- A bare `YYYY-MM-DD` parses as UTC and shows the previous day west of Greenwich, so `parseLocal` adds a time.
- A native form reset does not reach React state, so the default is restored by an effect.

## frontend/components/shared/notification-bell.tsx
- A failed request must not read as "all caught up"; reopening the menu retries.

## frontend/lib/finder/groups.ts
- Descriptions count only literal matches: a sentence is long enough to contain any few letters in order.

## frontend/lib/review-options.ts
- Wrong choices share a key term and a similar length with the card, so the odd one out does not give the answer away.
- ponytail: term overlap stands in for "same topic"; pass the card's concept if cards ever carry it.

## frontend/lib/server/login-destination.ts, legal.ts
- The token is forwarded by hand because the login response has only just set it: `cookies()` cannot see it yet.

## frontend/postcss.config.mjs
- Tailwind v4 runs only through this PostCSS plugin; without the file no styles render.

## frontend/proxy.ts
- It builds Cookie headers itself because `lib/server/api.ts` is server-only. Refresh needs both cookies: `refresh_token` for the
  rotation and `csrf_token` for the CSRF guard on `/api/auth/refresh`.
