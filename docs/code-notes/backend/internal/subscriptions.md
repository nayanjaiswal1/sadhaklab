# backend/internal/subscriptions

Feature doc: [billing.md](../../../money/billing.md#subscriptions).

## state.go

### `subscription.merge`
- Status and snapshot (period, price, cancel flag) have separate clocks, because some events carry only one of them.
- Gateways use whole seconds, so on a tie the higher `rank` wins (`invoice.paid` and a `trialing` update often share a
  second). A gateway never revives a cancelled subscription, so `canceled` ignores the clock.
- `incomplete` never becomes `past_due`: the first payment failed, so there is no access to protect.

### `subscription.mergeSnapshot`
Stripe switches a downgrade's price at once (no proration). While `pending_price_id` is set, the pending price applies
only when a snapshot starts at or after the known period end.

### `changeTiming`
Yearly to monthly is refused: the gateways disagree on how to pay back the rest of the year.

## events.go

### `Service.ApplyEvent`
- State, plan, emails (`email.send` jobs) and the `payment_events` mark commit together. A returned error makes the
  gateway retry; a problem a retry cannot fix is stored on the event.
- A live event for an ended row queues a gateway cancel: an unpaid Stripe checkout has no gateway ref, so erasure or
  org archiving could not cancel it earlier.

### `linkPayment`
Stripe's payment intent event can arrive before `invoice.paid`. For `linkRetryWindow` an unknown invoice is an error
(Stripe retries); after that it belongs to another product on the same Stripe account.

### `Service.refresh`
Gateway state goes through the webhook path, stamped with our clock. If our clock is ahead, a webhook created in the
gap is treated as old; the next event or sweep corrects it.

### `Service.Sweep`
Also confirms checkouts whose webhook was lost, when the gateway ref is known (Razorpay); they get access but no
`subscription_payments` row.

`ponytail:` `sweepBatch` (200) rows of each kind per run. A row whose gateway call always fails keeps its access and
its place. Page through them when there are more than 200 such rows.

## ending/ending.go

### `package ending`
Imports nothing from the app but `accounttier`, because `privacy` cannot import `subscriptions` or `jobs` (import
cycle through impersonation tests). So `cancelPriority` is the literal value of `jobs.PriorityHigh`.

### `AccountTx`
Used by account erasure and org archiving. Sends no email: the account is erased or its people are blocked.

## service.go

### `Service.Checkout`
The row exists before the gateway call and its id travels as metadata, so an event matches before the gateway ref is
saved. Each gateway has its own price row; the subscription row moves to the gateway being tried.

### `Service.Change`
A downgrade stores `pending_price_id` before the gateway call: the webhook can arrive before the call returns.

## admin.go

### `Service.AddPrice`
The amount is read from the gateway, never typed. Two gateways must sell a plan at the same amount, or a fallback
would change the price.
