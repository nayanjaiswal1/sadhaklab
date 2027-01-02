# backend/internal/emaillog

## log.go

### package

Status only moves forward (queued < sent < delivered < bounced < complained), so late or replayed webhooks cannot turn
a bounce back into delivered. Provider events are deduped on email_events(provider, event_id).

### `softBounceLimit`, `uncorrelatedWindowDays`

Soft bounces suppress only at the limit. The by-address fallback exists because SMTP sends and auth emails return no
message id to correlate.

### `Log.Begin`

A retried job reuses its row; a sent/delivered row is not reset.

### `Log.SuppressionReason`

An unsubscribe blocks only marketing and broadcast: a password reset still goes out.

## admin.go

### `Log.Resend`

Failed emails only, re-queued so they pass the same guards (suppression, breaker, quota). Suppressed ones need the
suppression lifted first.

## webhook.go

### `WebhookHandler`

Brevo does not sign payloads, so a configured `Authorization: Bearer <secret>` is compared in constant time. With no
secret, everything is refused: unauthenticated events could suppress arbitrary addresses.

### `mapBrevoEvent`

Event names arrive snake_case or camelCase. Brevo's numeric `id` is not a stable per-event key; message + event +
time is. Unhandled events are acknowledged so Brevo does not retry.
