# frontend/components/workspace/items
## conflict-dialog.tsx
Shown when update/move/transition 409s; `ActionResult.conflict` carries the current row. Only edited fields are compared;
only owner/manager may overwrite (resubmit with `current.version`).
## create-item-dialog.tsx
### `allowedTypes`, `defaultTitle`
epic/feature need manager+ or track lead, task/bug/subtask member+. AI suggestions only pre-fill; never auto-submit.
## doc-tab.tsx
### `STALE_MARKER`
Matches the text of backend `ErrStaleDocVersion` (models_phase3.go); change both together.
## gitlab-tab.tsx
### `large`
400 mirrors backend `MRSizeFlagLines`.
## item-board.tsx
Call it "Backlog board", never bare "board" (clashes with the marketplace board). No drag-and-drop on purpose.
## item-children.tsx
### `childTypes`
Approximation: epic/feature shortcut is manager+ only, although a track lead can create a feature from board/list.
## item-danger-actions.tsx
Delete only when `can_delete` (todo, single create event, creator or manager+); otherwise Archive.
## item-search-picker.tsx
Deliberately not a portaled Popover: it is used inside AlertDialogs (scroll-lock gotcha, docs/dev/frontend-gotchas.md).
## log-time-dialog.tsx
### `Schema`
Mirrors `TimeLogMaxMinutes` / `TimeLogNoteMaxLen` in models_phase4.go. Minutes stays a string (z.coerce breaks the
resolver typing).
## transition-buttons.tsx
Trust only server `legal_transitions`/`locked_transitions`; the static `ITEM_STATUS_NEXT` map is for the board only.
## transition-reason-dialog.tsx
The state machine requires the reason (and for `blocked` the blocking item) before the transition call.
