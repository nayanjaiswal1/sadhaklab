# frontend/components/sessions
## book-session-dialog.tsx
### `/credit/i`
ActionResult has no error code, so insufficient credits is detected by wording (`ErrInsufficientCredits` in
backend/internal/sessions/repo.go). Do not reword it without changing this.
### `groupId`
Group sessions are staff-scheduled, permission-gated server-side and cost no credits, so the credit gate is skipped.
## cancel-session-dialog.tsx, session-feedback-form.tsx, session-outcome-control.tsx
Time checks use a lazy `useState` initializer because Date.now must not run during render.
## credit-pack-card.tsx
Credits are granted by the webhook, not the checkout callback; the page refreshes twice to cover webhook lag.
## credit-pack-manager.tsx
### `PackFormDialog`
Stays mounted, so it uses `values` (not `defaultValues`) to re-sync when pointed at another pack.
## slot-picker.tsx
### `dateKey`
Local-calendar key; `toISOString().slice(0, 10)` shifts the day for timezones behind UTC.
### `latest`, `loadedFor`
Stale responses for a day/mentor already left are discarded (`latest`). The first load runs in an effect, once per mentor
(`loadedFor`), deferred with setTimeout so loadDay's state reset is not synchronous inside the effect.
## weekly-availability-editor.tsx
The whole week is replaced atomically on save; there is no per-row diff.
