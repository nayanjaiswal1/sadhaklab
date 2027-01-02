# backend/internal/platformpayments

## routes.go

### `Router.RegisterPlatformRoutes`
Super-admin only: refunds move money and replays re-run webhook side effects.

## service.go

### `package platformpayments`
Refund and replay reuse `mentoring.Service.Refund`, `sessions.Service.RefundPack` and
`mentoring.Service.ReplayEvent`, inheriting their idempotency and guarded transitions.

### `Service.ListPurchases`
Every search branch is an equality lookup on an indexed column.

### `inFlight`
A fresh unprocessed delivery is not yet "failed": the live handler is probably still running.

### `Service.Refund`
Idempotent; a stuck `refunding` purchase is retried. Intent is audited before the gateway call and outcome after,
so a crash between them leaves a trace.

### `Service.Revenue`
UTC days or ISO weeks. Refunds count on the day issued (credit notes; `refunded_at` for sales from before
invoices), so net moves when the money did.
