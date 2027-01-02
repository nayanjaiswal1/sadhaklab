# backend/internal/sessions

## availability.go

### `maxSlotWindow`
Slot expansion is O(days x rules x slots per day), so the `?from=&to=` range is bounded.

### `ExpandSlots`
- Precedence: a blocking exception beats an opening exception, which adds to the weekly rules.
- Taken slots are returned with `Taken=true`, not dropped, so a busy day does not look like a day off. Duplicate slots
  collapse to one and `Taken` wins. Slots inside min notice or beyond the horizon are not returned.
- Rules are wall-clock times in the rule's own zone (survives DST). Iteration pads a day either side for zone offsets.
  A rule whose zone no longer loads is skipped, not fatal.

### `validateRule`
The timezone is checked by loading it: an unknown name would make `ExpandSlots` silently hide the rule.

## routes.go

### `hostSessions`
Only people with `PermissionHostSessions` can set availability (QA #816: learners could put themselves in the booking
pool). Booking, cancel, reschedule and rating are authorized per row in `Service`, not per route.

### Refunds and `packs?all=true`
Pack refunds use `payments.manage_refunds`, like course refunds. `?all=true` is gated: learners must not list
inactive packs.

## models.go

### `PermissionManagePolicy`
Gates org-wide changes, including recorded payments: they add credits, so a weaker code would bypass the grant check.
Separate from `PermissionManageBooking` (migration 040) because instructors hold that one.

## repo.go

### `exclusionViolation`
The `mentor_sessions_no_overlap` / `_student_no_overlap` constraints are the double-booking guard. A deadlock (40P01)
also counts as `ErrSlotTaken`: concurrent inserts can deadlock on the exclusion index.

### `lockUserCredits`
A balance is a SUM over ledger rows, so there is no row to lock: every spend, revoke or clawback takes this advisory
lock first. A revoke may not make the balance negative (it would swallow the next purchase).

### `ListExceptions`
The date filter is loose by a day either side: `on_date` is local, the window is UTC.

### `CompletePurchase` / `ReversePurchase`
Guarded status UPDATEs make webhook redelivery a no-op. Complete accepts `pending` or `failed` (gateway retry). Reverse
caps the clawback at the current balance and records the rest as `reversal_shortfall`.

### `DeletePack`
A pack somebody bought keeps its purchase history, so it can only be switched off (`ErrPackSold`).

## repo_sessions.go

### `visibilityPredicate`
The one definition of who may see a session (mentor, student, group member). Use it in every read path; a caller with
no part in a session gets `ErrNotFound`, not `ErrForbidden`.

### `resyncLink`
Cancel, reschedule and retry share it: a session with a provider becomes due now with fresh attempts. A working link
stays `ready` while the remote meeting is moved, so the join button does not disappear.

### `SetCalendarEventIDTx`
The calendar event is created after the booking commits, so the link job can be faster. Copying `meeting_url` here
covers that order; the job covers the other.

### `GetNotes`
Private notes are filtered in SQL for students, so they never leave the database.

### `MenteeProgress`
Average rating is a scalar subquery: a feedback JOIN would count a session twice when both sides rated it.

## service.go

### `Book`
- No free-slot SELECT first: the exclusion constraint decides under concurrency.
- Credits and the upcoming cap apply to 1:1 only; charging a whole group would be a silent mass debit.
- The calendar projection runs after commit (`calendar.CreateEvent` opens its own transaction; nesting it under the
  advisory lock can deadlock). A booking without a calendar row is recoverable.
- Open problem: the `MaxUpcomingPerStudent` count runs before any lock, so concurrent bookings can exceed the cap.

### `Cancel`
Credit returns if cancelled before `CancelCutoffHours`, or whenever the mentor cancels. At most once
(`session_credit_ledger_refund_uq`).

### `SetOutcome`
Mentor only: a student must not be able to erase their own no-show.

### `MenteeProgress`
Being a mentor in the org is not enough: `HasMentoredStudent` stops any mentor reading any user's history by id.

## service_checkout.go

### `ConfirmPackPurchase`
- `mentoring` owns the single payment webhook and passes unmatched refs here. Amount and currency are re-checked: a
  valid signature does not prove the amount.
- `permanentErr` failures are acked instead of redelivered.

### `ReversePackPurchase`
A partial refund is left alone; `amountCents == 0` means a dispute (full reversal).

### `RefundPack`
Persists `refunding` before the gateway call, so a crash or gateway error can be re-run.
