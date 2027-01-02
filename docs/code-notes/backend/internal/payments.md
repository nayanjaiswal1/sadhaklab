# backend/internal/payments

## handler.go

### `PublicConfig`
`PAYMENTS_CURRENCY` is the one authority for all `*_cents` amounts; it is served, not copied into the frontend
build. The endpoint is public because the anonymous course catalog shows prices.

## provider.go

### `CheckoutParams`
`AmountCents` is the final post-discount price; providers never see or apply a discount.

### `Provider`
`CreateCheckout` must be idempotent per `PurchaseID`. `ParseWebhook` verifies the signature against the raw bytes
before any JSON decoding. `Refund` is always the full amount.

### `Event`
`StatusRefunded` (refund or dispute) revokes access. Amount 0 means a dispute, treated as a full reversal.

### `Replayer`
`ParseStored` checks no signature or freshness: feed it only a stored `payment_events.payload`, never a request body.

## razorpay.go

### `RazorpayProvider.CreateCheckout`
"receipt" is capped at 40 chars by Razorpay, hence the shortened id. The Go SDK has no idempotency header; double
submits are prevented by `mentoring.Service` reusing a live pending purchase row.

### `RazorpayProvider.Refund`
The Go SDK always sends "amount", so pass the original amount or the "full" refund is a zero refund.

### `razorpayWebhookTolerance`
A signature has no expiry, so stale payloads are rejected to stop replay (mirrors Stripe's 5 minutes).
`X-Razorpay-Event-Id` is not always sent; a composite key keeps `payment_events` dedup working without it.

## registry.go

### `FromConfig`
The stub is registered only when no gateway is configured and env is not production: a half-configured production
must never fall back to a provider that takes no money.

## stripe.go

### `StripeProvider.CreateCheckout`
Stripe rejects an explicitly empty optional param, so `customer_email` is set only when known.

### `StripeProvider.Refund`
Idempotency key `refund-<payment intent>`: a webhook retry after a failed DB write gets the first refund back, not
`charge_already_refunded` forever. Stripe keeps keys 24h, longer than the webhook retry window.

### `normalizeStripe`
Gate on `payment_status`: async methods (bank debits) send *completed* before funds clear, and only
`async_payment_succeeded` confirms them.

### `parseStripeReversal`
A partial refund is ignored; access is revoked only on full reversal.

## routing.go

### `TryCheckout`
Any error moves to the next gateway. A timed-out gateway may still have created a checkout, but the buyer never sees
it, so it cannot be paid.

## stripe_subscription.go

### `StripeProvider.ChangeSubscription`
Upgrades use `error_if_incomplete`: a declined card changes nothing.

### `parseStripeInvoice`
A trial's paid 0 invoice must not count as paying; a failed plan-change invoice must not make the running plan past
due. The 2025 API moved subscription id and period; endpoints can still send the old shape, so both are read.

## razorpay_subscription.go

### `razorpayYearlyCycles`
Razorpay needs a fixed charge count; the monthly and yearly values both mean 10 years.

### `RazorpayProvider.CancelSubscription`
A trial has no cycle to wait for, so it is cancelled at once.
