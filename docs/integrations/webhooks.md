# Outbound webhooks and product events

Signed event webhooks per organization, and anonymous daily product counters.

## Webhooks

### Where it lives

Organization settings > Webhooks (permission `admin.manage_security`), `backend/internal/webhooks`, tables
`webhook_endpoints` and `webhook_deliveries` (migration 013), cron `webhooks.deliver` (every minute).

| Event | Fires when |
|---|---|
| `enrollment.created` | a row is added to `enrollments`, whichever feature adds it |
| `course.completed` | the last lesson of the learner's pinned release is completed (`enrollments.completed_at` is set) |
| `certificate.issued` | a course certificate is created |
| `payment.completed`, `payment.refunded` | `purchases.status` changes to that value |

### Rules

- Database triggers write deliveries in the same transaction as the change: nothing is sent for a rolled-back change
  and no code path can forget. Add new events the same way.
- [Standard Webhooks](https://www.standardwebhooks.com) headers: `Webhook-Id` (event id), `Webhook-Timestamp`,
  `Webhook-Signature: v1,<base64 HMAC-SHA256 of "id.timestamp.body">`, keyed with the base64 part of the `whsec_`
  secret. A replay sends the same id, so receivers must drop ids already handled.
- Any 2xx is success. Redirects are not followed, and the client is kit `netguard` (SSRF guard).
- Retries after 1 min, 5 min, 30 min, 2 h, 6 h, 12 h, 24 h, then `failed` until someone presses Send again. Finished
  deliveries are kept 30 days.

CRM and Zapier need no code: point a "Webhooks by Zapier, Catch Hook" at an endpoint and map `data.user.email`,
`data.user.name`, `data.course.title`.

## Product events

- `product_events_daily` (migration 014) counts `page.viewed`, `lesson.started`, `lesson.completed`, `quiz.submitted`
  per organization, day and subject. It holds no user id, and page paths carry no query string (`pagevisits` rejects
  them).
- `user_active_days` holds one row per learner per active day (DAU, MAU, retention) and is deleted with the account
  (`ON DELETE CASCADE`). Both tables are purged after 730 days.
