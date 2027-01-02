# frontend/components/tasks
## capture-sheet.tsx
Never asks a follow-up. Dismissing with text in the field submits rather than discards; a failed capture keeps the text.
## plan-day-app.tsx
### `tzOffsetMin`
Offset is evaluated at the viewed date so DST is respected.
### drop handling
Compare against the view date, not `state.plan.date`: that lags at the server-guessed day until refetch, and the
mismatch silently dropped the task from every list though the PATCH persisted.
### `initialDateExplicit`
Without `?date=` the server guesses "today" in UTC; snap to the browser's today once on mount, and refetch when the
offset is not UTC (server-rendered window misses blocks).
### date stepping
`new Date("YYYY-MM-DD")` is UTC midnight; parse as `T00:00:00` local or Prev/Next sticks in negative offsets.
## plan-paths-lane.tsx
### `noteLine`
The backend flattens notes one line per block, so a newline means a richer note the one-line box must not edit.
### `useSyncExternalStore(queue.subscribe, ...)`
Subscribing is also what makes the queue flush on tab hide and page leave.
## plan-timeline.tsx
Clamp drops inside the day (a next-day start would vanish from view). `onPointerCancel` abandons a resize or the preview
sticks. `e.detail === 0` is keyboard activation (no pointer position): default 9:00.
## task-switch.tsx
Only way to reach /plan, Focus Wall and Habits from /now (no sidebar entries). Positioned `absolute`, not `fixed`: a
transformed ancestor in the shell rebased `fixed` and broke click targeting.
