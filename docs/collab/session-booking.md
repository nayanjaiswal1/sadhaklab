# Mentor Session Booking

One-to-one and group mentor sessions: mentors publish availability, people book slots, and the app handles credits,
cancellation, feedback, notes, meeting links and calendar entries.

## Where it lives

- Backend: `internal/sessions` (availability, booking, credits, packs), `internal/meetings` (Google Meet and Zoom), job
  `meetings.sync`.
- Pages: `/sessions/[sessionId]`, `/sessions/credits`, `/my-classes`, `/mentoring/availability`,
  `/mentoring/mentees/[studentId]`, `/settings/session-booking`. Server calls go through `frontend/lib/server/sessions.ts`.
- Settings: `org_settings.session_booking`, with the defaults in `sessions.DefaultConfig`. Organizations of the type
  `tutor` use the same code: [private-teacher.md](private-teacher.md).

## Rules

### Access

- The `session_booking` feature is on by default, because sessions worked before the setting existed. Turning it off is an
  explicit choice of an admin and hides the menu item.
- Booking, cancelling, moving and rating are checked per session inside the service, because a plain learner does all of them.
- `mentoring.manage_booking_policy` covers organization-wide changes: settings, packs, credit grants and recorded payments.
  The system instructor role does not have it. `mentoring.manage_session_booking` covers group sessions, which also need mentor
  access to the group.
- Only the host marks the outcome, writes notes and retries a failed meeting link. A student could otherwise erase their own
  no-show.
- A mentor sees the history of a student only after a session with them.

### Slots

- Slots are computed on read by `sessions.ExpandSlots` from a weekly pattern plus one-off exceptions, and are never stored. A
  blocking exception wins over everything; an opening exception adds time; then come the weekly rules.
- **Taken slots are returned with `taken: true`, not hidden.** A missing slot would read as "the mentor does not work then".
- Slots sooner than the minimum notice or past the booking horizon are dropped. One request covers at most 62 days.
- A rule stores an IANA time zone and wall-clock minutes, so "Tuesday 09:00" stays 09:00 when the clocks change
  (`TestExpandSlots_WallClockSurvivesDST`). An unknown zone is refused on save and skipped on read.

### Booking

- **Double booking is stopped by exclusion constraints** on mentor and on student over scheduled sessions, not by a check in
  code, which cannot win a race. The loser gets `ErrSlotTaken` (409) and the page refreshes the grid. Cancelled and completed
  sessions free the slot.
- One transaction checks the limit of upcoming sessions, locks and checks the credits, inserts the session and writes the `-1`
  ledger row.
- **The calendar event is created after that commit.** `calendar.Service.CreateEvent` opens its own transaction, and nesting it
  would deadlock against the credit lock. If it fails, the booking stays valid and the error is logged.
- A session is for one student or one group, never both (`mentor_sessions_subject_chk`). A group session charges no credits and
  has no upcoming limit, because the members did not ask for it one by one.

### Credits

- `session_credit_ledger` is append-only and the balance is `SUM(delta)`, so there is no second number to drift.
- **Every change takes `Repo.lockUserCredits` first**, an advisory transaction lock on user and organization. Without it two
  bookings can both read a balance of 1.
- Partial unique indexes allow one charge and one refund per session, so a repeated cancel refunds nothing more.
- A revoke cannot make a balance negative, because that would swallow the next purchase.
- Prices are in minor units of `PAYMENTS_CURRENCY` (paise for INR).

### Buying and refunding a pack

- Packs use the shared `purchases` table with `product_type = 'session_pack'`. The number of sessions is copied into `granted`
  at checkout, so editing a pack later does not change a paid purchase.
- Each gateway has one webhook URL, owned by the `mentoring` package. A delivery that matches no course purchase is offered to
  `mentoring.PackConfirmer`; `matched = false` means it belongs to neither.
- The amount and currency must equal the purchase, or it stays pending. A valid signature proves who sent the message, not that
  the amount is right.
- A free pack is credited at once, because several gateways refuse a zero amount.
- A refund or dispute takes back only credits that are left. The rest is logged and stored as `reversal_shortfall`.

### Cancelling

- The student gets the credit back when the cancellation is before the cutoff, or when the mentor cancels, however late. A late
  cancellation by the student is allowed but loses the credit. The answer says which of these happened.
- Cancelling also removes the calendar entry, best effort.

### After the session

- The outcome is `completed` or `no_show`, only after the start and only from `scheduled`, so it cannot be flipped later.
- Both sides can rate once the session has ended. Rating again edits the same row.
- Mentor notes are private unless shared. `Repo.GetNotes` filters in SQL, so private notes never leave the database for a
  student.
- Losing the calendar event never deletes the booking (`ON DELETE SET NULL`).

## Meeting links (Google Meet, Zoom)

An organization can connect one Google and one Zoom account on `/org/settings/integrations` and pick which one new sessions
use, or keep manual links. A session booked without its own link gets a room from the picked provider. A manual link is left
alone. The env vars are in [ENV_VARS.md](../../ENV_VARS.md#meeting-links-google-meet--zoom).

- **Booking never waits.** It only marks the row `link_status = 'pending'`. The `meetings.sync` job creates the room and writes
  the link to the session and the calendar event.
- **One room per session.** For Google the event id and the first conference request id come from the session id, so a second
  insert answers 409 and the job reads the existing event. Zoom has no such key: the session id is written in the meeting's
  agenda and the job looks for it before it creates.
- Moving and cancelling queue the same job. A remote meeting that is already gone counts as removed.
- Google can answer before the room exists. The job reads the event again on its next try, and asks for a second room only if
  Google reports that the first one failed.
- 8 tries, waiting 1 minute and then doubling up to 1 hour. Then the link is `failed` and the mentor sees the reason and a
  "Try again" button. An expired connection or a session that is over fails at once.
- Tokens are encrypted, one row per organization and provider in `org_meeting_connections`, and refreshed under a row lock.
  Reconnecting retries the future sessions that failed.
- Google invitations and reminders are off. Our own calendar reminder job sends them, so nobody is told twice.

## Limits and open problems

- The connected account hosts every meeting, not the mentor. Zoom meetings therefore open without the host and without a
  waiting room. One Zoom user cannot host overlapping meetings on most plans, so an organization with parallel sessions should
  use Google Meet.
- After a disconnect, rooms that exist stay open and are no longer moved or deleted.
