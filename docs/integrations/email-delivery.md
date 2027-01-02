# Email delivery and failure handling

How email is sent, what happens when sending fails, and what is not covered.

## Where it lives

- `backend/internal/jobs/handlers/email.go` (`email.send` jobs), `invite.go` (`invite.bulk`),
  `workspace_invite_email.go`; `backend/internal/auth/email.go` (auth message bodies).
- Transport: Brevo API when `BREVO_API_KEY` is set, else SMTP (`SMTP_*`). Both come from kit `mailer`; see kit
  `docs/mailer.md`.
- `backend/internal/emaillog/`: `email_log` (one row per `email.send` job), `email_suppressions`, Brevo webhook
  `POST /api/webhooks/email/brevo` (bearer `BREVO_WEBHOOK_SECRET`; 503 when unset), platform-staff log, resend and
  suppression routes under `/api/admin/platform/email`.

## Rules

- Auth email goes through the queue (idempotency-keyed on the token hash), so an outage delays it and never blocks the
  response. This also narrows the timing gap between a known and unknown address on forgot-password.
- The token is removed from the job payload once the email is sent or suppressed.
- Every send has a deadline (auth SMTP/API 20s).
- Permanent errors (5xx reply, malformed address) go dead at once (`jobs.Permanent`). Other failures back off
  exponentially, capped at 5 min, until `max_retries` (default 3).
- Throttling (4xx/429) becomes `jobs.RetryAfter` (`EMAIL_THROTTLE_BACKOFF`) and uses no retry. A Redis circuit breaker
  (`EMAIL_BREAKER_*`) pauses `email.send` after repeated transient failures.
- `email.send` jobs of an org have a quota (`EMAIL_ORG_MAX_PER_MINUTE`, `_PER_DAY`, overridable in
  `org_settings.jobs`); over it they are deferred, never dead.
- Suppressed addresses are not sent to: hard bounce, complaint, or 3 soft bounces in 30 days (from the webhook), or a
  manual block. An `unsubscribe` suppression still lets transactional mail through.
- A dead `email.send` never alerts by email (it would loop during an outage); operators see it in the app, see
  [ops-alerts.md](../ops/ops-alerts.md). `OnDead` hooks exist for `email.send` and `invite.bulk`.
- Invites show their result in `org_invites.email_status` / `email_error`; a dead chunk marks its unsent invites failed
  and the list offers Resend.
- Org invites: chunks of 50, one `invite.bulk` job per chunk, sent serially and paced by `INVITE_SEND_DELAY`.
- Production refuses to start while `SMTP_HOST` is the `localhost` default. Outside production only
  `DEV_EMAIL_ALLOWLIST` addresses get real email (`cfg.ShouldSendRealEmail`).

## Limits and open problems

- "sent" means the provider or SMTP server accepted it; delivered, bounced and complained arrive only via the Brevo
  webhook.

## Not built

- Telling a user that their own verification or reset email died: only operators see it. Needs a product decision.
