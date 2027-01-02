# backend/internal/calendar

## handler.go

### `func (Handler) EventsICS`
No session: `?token=` is the proof of access (external calendar clients cannot send cookies). The -1/+11 month
window stays within `maxRangeWindow`; -1/+1 year would be rejected.

## invite.go

### `func newFeedToken`
`generateRawToken`/`hashToken` are deliberate copies of the orgs invite helpers; each package keeps its own.

### `func (Service) InviteExternal`
An invite changes who can see or edit, so it needs the mutate permission. The token goes only to the invited
email, only its hash is stored, and a failed send deletes the invite.

### `func (Service) AcceptInvite`
Needs a session whose verified email equals the invited one; the token alone is not proof. No account or org
membership is created, and the token is consumed once, in the same transaction as the attendee insert.

## models.go

### `const EventTypeAssessment, EventTypeGroup, EventTypeCourse, EventTypeLesson`
Virtual types synthesized by `Repo.ListRange`: never stored, not in the `event_type` CHECK, and virtual events
cannot be mutated, RSVPed or invited to.

## recurrence.go

### `type RRule`
Deliberate RFC 5545 subset: FREQ DAILY/WEEKLY, INTERVAL, COUNT or UNTIL (if both, UNTIL wins). No BY* modifiers.

### `const maxOccurrenceScan`
Caps the scan inside [from, to] only; the first index is computed in closed form, so distance from the series
start costs nothing (DST is corrected by a small nudge loop).

## repo.go

### `func (Repo) GetEventUnscoped`
No org filter: only for invite accept, after the token and email checks.

### `const externalAttendeeSQL`
An accepted external invitee (not an active member of the event's org) sees the event from any org they use.

### `func (Repo) Restore`
Flips only cancelled rows, so reverting an MCP delete cannot restore something never deleted.

### `func (Repo) listVirtualAssessmentEvents`
Its access filter reimplements `assessment.Repo.IsUserAssigned` (avoids the import); keep them in step.

### `func (Repo) ListDueForReminder`
System-wide, not org-scoped (reminder cron). Returns recurring masters that may not occur in the window; the caller
must run `ExpandOccurrences`.

### `func (Repo) ResolveFeedTokenHash`
Also requires an active user, membership and org, so a removed member's feed URL stops working.

## routes.go

### `func (Router) RegisterRoutes`
No route-level RBAC on purpose: plain members manage their own events; `Service` gates each mutation (owner/editor
attendee or `calendar.events.manage`).

## service.go

### `const maxRangeWindow`
Bounds `?from=&to=` so a request cannot force a full-history scan or unbounded recurrence expansion.

### `func normalizeAndValidateEvent`
Returns the defaulted event: callers must use the returned value, or an empty visibility hits the DB CHECK.

### `func checkStatusChange`
Cancel and restore only via Delete/RestoreEvent (they drive series exclusions). A recurring master stays
`scheduled`; outcomes go on a single occurrence.

### `func (Service) CreateEvent`
No reminder is enqueued: the `calendar_reminder` job sweeps by time window.

### `func (Service) UpdateEvent`
On a recurring master, scope=single detaches a copy (new row, starts `scheduled`) and excludes that occurrence.
Deleting a single occurrence only records the exclusion.

### `var ErrFeedTokenExists`
Only the feed-token hash is stored, so the URL cannot be shown again. Minting silently would break existing
subscriptions; the caller must ask with `rotate`.
