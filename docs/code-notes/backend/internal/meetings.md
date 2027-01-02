# backend/internal/meetings

Feature: [docs/collab/session-booking.md](../../../collab/session-booking.md#meeting-links-google-meet-zoom).

## google.go

### `func (googleMeet) Ensure`
The event id is the session UUID without dashes (Google allows 0-9, a-v). A deleted event keeps its id as
`cancelled`; patching revives it instead of failing on 409. `guestsCanSeeOtherGuests` is off so group members do not
see each other's addresses.

### `func googlePatch`
A pending conference is never requested again; only a `failure` or missing one gets a new request.

## zoom.go

### `func (zoom) find`
Zoom has no idempotency key; the agenda starts `Session ref: <id>` so a lost create is found again.
ponytail: reads at most 10 pages of 300; more upcoming meetings is an error (never a second room). Use a per-session
host or the `tracking_fields` filter if reached.

### `zoomSettings` in `Ensure`
The org account is host and is usually absent, so `join_before_host` is on and the waiting room off.

## service.go

### `func (*Service) CompleteConnect`
The state row is deleted before the code exchange (single use) and matched on the signed-in user, so nobody can attach
their account to another admin's org. A missing calendar scope or refresh token is refused.

### `func (*Service) accessToken`
The row lock is held during the refresh call (15 s timeout): Zoom refresh tokens work once, so two replicas
refreshing together would lose the connection. Only `invalid_grant`/`invalid_token` mark `expired`. Provider error
text is not passed on (it can echo request data).

### `func (*Service) RequestLinkTx`
Runs in the booking transaction and never calls a provider.

## sync.go

### `func (*Syncer) claim` and `func (*Syncer) finish`
A claim pushes `link_next_at` five minutes ahead as the lease. A cancel/reschedule overwrites it, so `finish` keeps
the newer request. Every provider call reads remote state first, so reruns are harmless.
