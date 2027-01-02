# frontend/lib/mentoring

## actions.ts

### `startCheckoutAction`, `purchaseStatusAction`

Checkout grants no access; a webhook confirms. Revalidate only once confirmed, so a pending poll never looks like success.

### `refundPurchaseAction`

Admin-only (`payments.manage_refunds`), never self-serve: a human reviews before money moves.

### `issueCertificateAction`

Server enforces: a mentor only for their assigned student; instructor/admin for any enrolled student.
