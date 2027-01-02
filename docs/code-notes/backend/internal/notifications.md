# backend/internal/notifications

## models.go

### `type New`
The caller must make `DedupeKey` stable across redeliveries; uniqueness is (user_id, dedupe_key). By convention set
`AlsoEmail` only for high priority.

## routes.go

### `func NewRouter`
Not `New`: that name is the input struct.

## service.go

### `const emailSendHandler`, `type emailJobPayload`
Duplicates of `handlers.HandlerEmailSend` and `EmailPayload` to avoid an import cycle; keep them in sync.

### `func (Service) Notify`
The in-app row is always written in the caller's tx. Email/push follow `email.<category>` / `push.<category>`
preferences (off only when false); side effects fire only on a fresh insert. Push needs VAPID and an active
subscription and is delayed to the end of quiet hours. Security mail goes straight through email.send, so preferences
cannot silence it.

### `func (Service) enqueueEmail`
Enqueued on the pool, not the caller's tx.

## unsubscribe.go

### `const UnsubscribePath`
Public, no auth; the signed token is the proof. The path stays `/api/public/digest/unsubscribe` so emailed links work.

### `func TokenFor`
HMAC token with no expiry and no table: it can only switch one email off. The digest key signs
`revision_digest:<id>`; changing that breaks links already sent.

## prefs.go

ponytail: preferences live as flat keys in the existing `user_profiles.notifications` jsonb instead of a
notification_preferences table (already saved by the preferences page, written by unsubscribe, covered by GDPR
export/erasure). Ceiling: no per-org defaults and no SQL reporting on opt-outs; move to a table when either is needed.

Categories come from the notification type prefix; unmatched types fall into `other`.

### `func QuietUntil`
Whole hours in the user's time zone (UTC if unset); start == end is off, start > end is overnight. Built with
`time.Date` so the wall-clock hour survives DST.

### `func ValidatePrefs`
Only checks keys it owns; leaves other notification keys alone.

## push.go

### `type PushSender`
ponytail: one job per notification sends to all the user's subscriptions, so a retry after 429/5xx resends to ones
that succeeded (the service worker `tag` replaces the shown message). Split per subscription if the load matters.

### `func newPushClient`
The endpoint comes from the browser, so calls go through the guarded client and follow no redirects. `publicHost` in
`models.go` only gives an early, clear error; names are resolved and checked when the client connects.

### `func classifyPush`
404/410 deactivates the subscription; 429/5xx and network errors retry; other 4xx are recorded, not retried.

## unsubscribe_token_test.go

Tokens are built at run time so the secret scanner never sees a key-shaped literal.
