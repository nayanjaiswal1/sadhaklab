# Google Calendar account sync (not built)

Opt-in two-way sync between a MindForge calendar and the user's Google Calendar. No `/api/calendar/google/*` route, table or
page exists; only the in-app calendar (`backend/internal/calendar`) and its ICS feed
(`GET /api/calendar/events.ics?token=`), which stays as the no-OAuth option.

## Not built
Decisions to keep:
- Opt-in only, started by the user from Settings; no auto-prompt, no org-forced sync.
- A consent flow separate from login (`auth/social.go` stays login-only) with its own callback and CSRF state; offline access
  with `prompt=consent`. Scope `calendar.events` only, never full `calendar`.
- Disconnect revokes the token at Google, stops jobs, deletes token and watch channel.
- Tokens encrypted at rest (an encryption vault keyed by `ENCRYPTION_KEY` already exists; reuse it rather than adding a key).
- Push owned or attended `calendar_events` rows through the job system; never virtual assessment events. Keep an
  event-to-Google-id link per user; pass the RRULE through instead of expanding it.
- Tag pushed events with `extendedProperties.private.mindforge_event_id`; pull skips them, or they echo back as duplicates.
- Pulled external events are read-only, stored apart from `calendar_events`. Incremental via `sync_token`, full resync on 410.
- Webhook is public: match the channel id, treat it only as a trigger, re-fetch with the stored token, never trust the body.
  Channels expire (about 7 days) and need renewal; without a public HTTPS URL fall back to polling.
- `invalid_grant`: mark the link expired, stop retrying, ask to reconnect.
- Conflicts: last write wins, no merge UI. A Google-side deletion (404/410) clears the link.
- Account deletion revokes the Google token, not only cascades rows. Sync state is strictly per user.
