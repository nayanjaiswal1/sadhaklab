# frontend/lib/paths

## actions.ts

### `force_new`

The near-duplicate guard is for the AI connector; a person typed the name on purpose.

### `updateProgressNotesAction`, `saveDailyLogAction`

No `revalidatePath`: autosave would re-run the whole path page and remount the editors. The note editor refreshes once
on leaving.

### `generatePathAction`

Async job: returns the shell and the page polls until status leaves "generating".

### `importGuestProgressAction`

`positions` are 1-based in path order (a fork keeps source order); `guestId` lets the server drop the guest's anonymous
stats row. Chunks of 100 (backend cap), each all-or-nothing.

### `resetPathProgressAction`

Problems also on another sheet keep their progress (`kept_shared`).

## generation-poll.ts

### `POLL_TOTAL_MS`

Stop auto-refreshing eventually (WCAG 2.2.1).

## duration.ts

### `MAX_DURATION_DAYS`

Mirrors `paths_duration_days_check`.

## grid.ts

### `status` column

Checkbox cycle order is the three looks; a click's effect comes from the problem's state (`checkClickOp`).

### `today`

Null until the browser knows the visitor's day; revision cells stay empty until then.

## group-items.ts

### `GroupBy`

`meta:<key>` groups by item metadata, so new data needs no code.

## guest-progress.ts

### `GuestStore`

Guest progress stays in this browser (`mf:guest:v1:<kind>:<ref>`); the server only learns a signed random id and the
progress percent. Reports at most once per load plus on percent change. A problem ticked on any sheet counts on all,
and unticking must drop it from the others or it returns on reload.

### `percentOf`

Rounded down so only a finished path is 100; the backend derives the bucket from it.

### `postPresence`

A stored id the server did not sign (key rotated or tampered) is dropped and re-issued.

## icons.tsx

### `PATH_ICONS`

Mirrors `pathIcons` in `backend/internal/paths/icons.go`.

## learning.ts

### `activeDays`

A count in a window, deliberately never a resetting streak.

### `plainNote`

Null for anything richer than one plain paragraph, so the one-line box never overwrites a richer note.

## last-opened.ts

### `listeners`

Remembered in sessionStorage, so each tab keeps its own last-opened row per sheet.

## plan.ts

### `safeHref`

Stored links are untrusted: only http(s) may reach an href.

### `parseIsoDate`

Parse as local date; UTC would shift the day west of Greenwich.

### `applyItemPatch`

The start date is recovered from `due_on - day_offset`; without a current due date it stays null until the server copy.

### `dueLabel`

A missed date is stated plainly ("Was due ..."), never as failure.

## preferences-saver.ts

### `pathPreferencesSaver`

One per tab, not per path: view and grouping belong to the user.

## progress-export.ts

### `parseExport`

Keyed by `topic_tag` so backups restore onto any sheet sharing problems. Import adds and never clears.

## progress-link.ts

### `MAX_FRAGMENT_BYTES`

Format `#p=1-14,20&s=2026-11-01&n=5&c=120`: p 1-based done positions, s start date, n per day, c item count (rejects a
link made for another version). A fragment never reaches a server. Ranges are clamped before looping so "1-999999"
cannot stall the page. Merging only adds.

## progress-ops.ts

### `ProgressOp`

Mirrors `backend/internal/paths` (`ProgressOp`). `applyOp` predicts what the backend will do; ops it would reject
leave the item unchanged.

### `LAST_WINS`

Only repeated setters collapse. Status and revision ops depend on prior state, so the server replays them in order.

### `addDays`

UTC, like the backend.

## revision.ts

### `revisionState`

The server owns the next due date (`revision_at`); later steps are projected from it.

### `fromDateInput`

Sends local noon so the calendar day survives UTC.

## row-id.ts

### `revealRow`

A view hiding the row (collapsed group) claims the scroll via `onRevealRow` and opens it first.

## save-queue.ts

### `SaveQueue`

Batches a burst into one request, oldest first. A rejected batch also drops later queued changes, since they were made
on top of it. Server answers stay on screen briefly (`confirmedFor`) so the view does not flicker back before refreshed
data arrives. Hiding the tab flushes; closing with unsaved changes asks first.

## skill-template.ts

### `SkillInput`

Tools named in the text as `name(...)` must exist in `backend/internal/mcpconnect` (`tools` or `publicTools`);
`TestSkillTemplateToolsExist` parses this file, so keep tool mentions in that form only.

## solved-filter.ts

### `solvedInRange`

Days are judged in the viewer's time zone.

## use-today.ts

### `useToday`

Null on server and during hydration: the visitor's timezone is unknown there, and rendering "due in 2d" would mismatch.
