# backend/internal/mentoring

Purchases are rows of the `purchases` table.

## handler_webhook.go

### `func (Handler) Webhook`
Public route; the gateway signature is the only auth. The signature covers the raw bytes, so nothing may decode the
body before `Provider.ParseWebhook`. An internal failure answers non-2xx so the gateway redelivers.

## handler_tickets.go

### `func (Handler) CloseTicket`
Student, assigned mentor or `mentoring.assign_tickets`: either/or, so checked in the handler, not middleware.

## models.go

### `type MentorDirectoryEntry`
Bio/title show to org members regardless of `public_enabled`, which only gates `/u/{slug}`.

### `type MentorProfile`
Extra stats are kept out of the directory list query. "Mentorship hours" counts past, non-cancelled
`mentor_session` events: there is no "session happened" signal.

## repo.go

### `func createPurchase`, `func (Repo) LockCouponForCheckoutTx`
The coupon row lock must be held through `CreatePurchaseTx` in the same transaction: it makes `max_per_user` and
`max_redemptions` atomic.

### `const purchaseHoldWindow`, `func (Repo) ExpireStaleCouponHolds`
Abandoned pending checkouts are failed so they do not hold a coupon until the gateway expires them (never, on
Razorpay).

### `func (Repo) MarkPurchaseCompletedTx`
The guarded status transition is the real idempotency backstop for duplicate webhooks. `failed` can also complete
(Razorpay retries on the same order). The coupon link is dropped rather than rejecting money already taken.

### `func (Repo) MarkPurchaseFailed`
Only from `pending`: a late failure event must not downgrade a completed purchase.

### `func (Repo) MarkPurchaseRefunding`
Refund intent is saved before the gateway call, so a crash leaves a visible `refunding` row.

### `func (Repo) InsertPaymentEvent`
A redelivery of an unprocessed event returns `shouldProcess=true`; only a processed one is skipped.

### `func (Repo) MarkPaymentEventError`, `func (Repo) RecordPaymentEventFailure`
Permanent errors are acked 200 and left for an operator; retryable ones keep `processed_at` NULL.

### `func (Repo) HasActiveMentor`, `HasBeenMentoredBy`, `ClaimTicket`, `CloseTicket`
`kind='mentorship'` only: a direct DM (`kind='direct'`) is not a mentor assignment and must never be claimed or
closed here, or count toward rating/certificate eligibility. Past assignments are not kept.

### `func (Repo) ClaimTicket`
Missing and not-open return the same error, so another org's ticket does not leak.

### `func (Repo) CreateReport`
Open problem: writes `content_reports` with status `open` (`ReportStatusOpen`), and resolve writes `resolved`; the
table's status CHECK allows only pending/reviewing/removed/dismissed.

## routes.go

### `func New`
Build `ticketsRepo` (`tickets.New`) first; both share one pool.

## service.go

### `type PackConfirmer`
One webhook URL per gateway, so this package fans out to session credit packs. `matched=false` means "not mine":
logged no-op, not a gateway retry storm.

### `func (Service) AssignTicket`, `func (Service) GetOrCreateConversation`
The target must hold the mentor role in this org.

## service_purchase.go

### Regional pricing (#282)
`StartCheckout` charges the lower of regional (PPP) price and coupon (`ppp.Best`); the losing coupon is not redeemed.
`GetLivePendingPurchase` also matches the amount. In `processEvent`, a PPP purchase whose `Event.PayerCountry` differs
from the stored country is refunded in full and never enrolled (`refundCountryMismatch`); an empty payer country
(Razorpay, stub) skips the check. See [regional-pricing.md](../../../money/regional-pricing.md).

### `func (Service) StartCheckout`
Never grants access; only a confirmed webhook does, except a 100%-off coupon (no gateway call). An unpublished
course returns `courses.ErrNotFound`. A live pending purchase is reused so the gateway call stays idempotent per
PurchaseID.

### `func (Service) completeZeroTotalCheckout`
`payment_events.payload` is NOT NULL, so a synthetic payload is recorded.

### `func (Service) Refund`
The gateway call is outside the DB transaction and happens before the row is marked refunded.

### `func (Service) handleReversal`
A partial refund keeps access; a ref matching no course purchase is offered to the credit-pack confirmer.

### `func (Service) ReplayEvent`
Replays without a signature check (the body was verified at receipt). Safe because every transition is guarded.

### `func (Service) processEvent`
Amount and currency are checked against our row: a valid signature does not prove the charge we asked for. A second
paid checkout for one course is acked and left flagged for a manual refund.

### `func (Service) confirmPurchase`
A lost coupon race must never cost the student a paid enrollment.

### `func (Service) ReconcilePayments`
Only alerts (repeating until resolved); it cannot re-drive a confirm.
