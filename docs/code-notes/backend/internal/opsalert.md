# backend/internal/opsalert

Alert frequency per handler is set in `ops_alert_rules`; see [ops-alerts.md](../../../ops/ops-alerts.md).

## service.go

### `const emailSendHandler`
Duplicates `handlers.HandlerEmailSend` (import cycle). A dead `email.send` job never alerts by email, or an SMTP
outage would loop.

### `func (Service) OnJobDead`
Never returns an error, so the worker is unaffected.

### `func (Service) recipients`
`notifications.org_id` is NOT NULL, so super admins are attributed to their oldest active org; those with no org are
skipped.
