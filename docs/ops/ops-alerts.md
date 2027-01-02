# Ops alerts

Operators get in-app notifications (plus email for high severity) when jobs or operations fail.

## Where it lives
- `backend/internal/opsalert`, jobs `ops.health` (`*/5 * * * *`) and `ops.digest` (`0 8 * * *`), `backend/internal/clienterrors`.
- `GET|PUT /api/admin/ops-alert-rules` (platform super admin), table `ops_alert_rules`; jobs UI `/platform/jobs`.
- Env: `OPS_QUEUE_STALE_MINUTES` (15), `OPS_EMAIL_DEAD_RATE_PERCENT` (50), `OPS_EMAIL_DEAD_MIN_SAMPLE` (5),
  `OPS_BACKUP_STALE_HOURS` (0 = backup-age check off).
- Prometheus alerts are separate: [runbooks/alerts.md](runbooks/alerts.md).

## Rules
- Every dead job alerts (`Registry.OnAnyDead`) on top of the handler's `OnDead`; `OnJobDead` only logs its own errors, never
  fails the worker.
- Recipients: a job with `org_id` goes to that org's holders of `admin.manage_org`; otherwise to all `super_admin` users,
  filed under their oldest active org (`notifications.org_id` is NOT NULL). A super admin with no org is skipped.
- Rule per handler, `'*'` is the default; `enabled = false` silences that handler.
- `high` means high priority and email, except `email.send`, which never emails (it would loop during an SMTP outage).
- One notification per dedupe window per handler and scope. When dead jobs of a handler exceed `storm_threshold` within
  `storm_window_minutes`, one storm alert replaces the per-job ones.
- `ops.health` (super admins, deduplicated per condition per hour): queued one-time job older than the stale limit;
  `email.send` dead rate over 15 min; job running longer than 2x its `timeout_ms`; no backup within the stale limit or latest
  restore drill failed ([backup-dr.md](backup-dr.md)); site-paid AI feature with 80%+ errors over 24 h (5+ calls).
- `ops.digest`: one low-priority daily summary per super admin and per org admin; skipped when there is nothing to report.

## Browser errors
`app/error.tsx` and `app/global-error.tsx` post to the public `POST /api/client-errors` (8 KB cap, rate limited). The server
scrubs the report (emails, ids, long tokens, query strings) and logs one JSON line with `"event":"client_error"`, `digest`,
`route`, `release`, `request_id`, `fingerprint`. It alerts platform admins as `ops.client_error` under rule `client.error`
(falls back to `*`), deduplicated by fingerprint, at most 10 alerts an hour. The page shows the Next digest as "Error ID".
