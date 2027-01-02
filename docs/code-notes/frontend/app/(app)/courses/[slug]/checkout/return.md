# frontend/app/(app)/courses/[slug]/checkout/return

## checkout-status-poller.tsx

### `CheckoutStatusPoller`

The gateway redirect can beat the webhook, so redirect is not success: poll (about 30 s) until status is completed.
