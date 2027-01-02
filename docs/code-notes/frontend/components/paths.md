# frontend/components/paths
## autosave-field.tsx
### `save` prop
Must be a stable reference (useCallback): a new one restarts the saver.
## dismissible-notice.tsx
### `DismissibleNotice`
Closed state is saved on the account (`PathNotices` in backend/internal/paths/models.go) or, for a guest, localStorage;
a guest notice is hidden on the server render so a closed one never flashes.
## group-accordion.tsx
Reacts to the Expand/Collapse all signal by comparing ids during render, not in useEffect.
## insights-analytics.tsx, progress-meter.tsx
Use `percentOf` for path progress everywhere so header ring and /paths cards never differ by rounding (issue #794).
## insights-queue.tsx
### `InsightQueue`
Solved problems with no revision due (or "No revision needed") are in none of the queues. Filter is `?queue=`.
## insights-sidebar.tsx
The streak here is per path, not the account-wide one on the profile.
## new-path.tsx
### `ownLists`
Combine merges item lists, so generated paths (with phases) are not offered.
### `requireAnyPermission(ACCESS.PRACTICE)`
AI generation spends LLM quota: practice.use on top of content.paths.
## path-controls.tsx
### `UNTRACKED_STATUSES`
Browser-kept (guest) progress has no revisit or star.
### `hrefFor`
Every choice is spelled out in the URL so the chosen value always beats the saved one.
## path-detail-body.tsx
### `view`, `groupBy`
Order is URL, then account preference, then default; a grouping the data no longer supports falls back to topic.
### `visible`
Filter on the queued changes, but hand rows the base items (they apply the queue themselves).
### `firstOpen`
ponytail: tracked only (a guest's ticks load after mount); one scan per open, find() per item is O(n^2) at path sizes.
### `clearFilter`
Uses nuqs setters, not a Link: a plain navigation does not reset nuqs-written params.
## path-grid-table.tsx
### `useOptimisticItems`, `rows`
The element edits `rows` in place, so the array must stay referentially stable and only be replaced when what rows show
changes; rebuilding after a save that repeats the click's result caused flicker.
### `onLinkOpen`
The Problem link is inside the table's shadow DOM, so the opened problem is matched by URL.
## path-note-block.tsx
The empty read-only skeleton is short on purpose: one taller than the real content shifts blocks mid-scroll.
## path-note-editor-inner.tsx
### `settle`
Autosaves never refresh the page; leaving the note flushes, then re-reads page data once for the other views.
### `useEditor`
TipTap keeps its own editable state when options change, so `editable` is applied from a ref on the same instance
(no remount, unsaved typing survives, no update event).
## path-notes-panel.tsx
### `findScrollParent`
The feed scrolls inside react-resizable-panels, so observers need that box as explicit `root`.
### `activeTops`, `observeBlocks`
Topmost intersecting block is chosen from tracked tops (the last callback entry caused a stuck highlight). The observers
are set up in a useCallback ref keyed on `items`; without it every highlight change rebuilt them and froze the tab.
`mountedIds` only grows: editors mount lazily (400+ problem paths) and stay mounted.
## path-notes-view.tsx
### `ids`
Snapshotted when the view opens, so clearing a note while editing does not make its card vanish.
## path-split-view.tsx
### `FOLLOW_DEBOUNCE_MS`, `suppressFollowUntil`, `pendingTargetId`
Right-to-left follow is debounced, and suppressed after a left-row click until the scroll actually arrives at the target
(a fixed delay fails on long scrolls); `FOLLOW_SUPPRESS_MAX_MS` is only a safety net.
### scroll after opening the panel
Wait a frame for the panel DOM; the left list remounts at scrollTop 0, so jump it back to the clicked row.
### `h-(--path-pane-h)` wrapper
Required: react-resizable-panels only scrolls independently when an ancestor gives a real height.
## path-summary.tsx
### `handlePointerEnter`
Tooltip coordinates are relative to the line: the card's hover transform would break `fixed` positioning.
## path-table-row.tsx
`min-h-3` keeps the revision line so ticking a problem never changes row height.
## progress-sync-context.tsx
### `ProgressSyncProvider`, `GuestProgressProvider`
One debounced save queue per page; `send` must be a stable reference. Untracked visitors use the same queue writing to
the browser GuestStore. The save answer only overlays progress fields (it carries no title, category and so on).
## reset-progress-dialog.tsx, use-import-progress.ts
Call `queue.flush()` before reset or import: queued changes saved afterwards would bring ticks back or overwrite it.
## revision-panel.tsx
### `todayInput`
Outside the component for react-hooks/purity.
### `rangeFor`
A done revision stays between its neighbours; the next due date can move anywhere.
## revision-settings.tsx
Clear the file input value so picking the same file again still fires.
## solved-filter.tsx
Picking one date fills the other, so the range is never half-open (`?solved=`).
## today-row.tsx
### `line`
null when the note is richer than one plain paragraph, so the one-line box never overwrites it.
## today-strip.tsx
### `due`
The server owns which day is current (`currentDay`); earlier open items are carried over.
