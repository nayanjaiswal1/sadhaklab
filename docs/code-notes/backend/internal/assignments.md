# backend/internal/assignments

## handler.go

### `exportCSV`

Everything is checked before the first byte: a streamed 200 cannot be un-sent.

## reminders.go

### `Reminders.Run`

Idempotent: one due and one overdue notice per (assignment, learner) via dedupe keys, safe for re-runs and
overlapping runs. `overdueWindow` stops a first run from flooding old deadlines.

## service.go

### `Create`

Assigning enrols (courses) or subscribes (paths) in the same transaction; later group joiners inherit through
`groups.EnrollInGroupCourses`.

### `Delete`

Removes only the requirement; recipients stay enrolled with progress.

### `myLimit`, `pickerMax`

ponytail: no paging for a learner's own list (100 most urgent) or the pickers (500 each); add search and paging
past that.

## state.go

### `progressJoin`

`enrollments.completed_at` is never written: a course is complete when every non-deleted module is. A path is done
per topic (`topics.DoneSQL`), same rule as the Learn hub.

### `recipientsCTE`

Group assignment covers subtree students once each; members not active in the org are excluded. `pred` must be
self-contained; the caller starts with `WITH RECURSIVE`.
