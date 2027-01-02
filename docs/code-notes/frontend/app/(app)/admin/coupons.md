# frontend/app/(app)/admin/coupons

## actions.ts

### `updateCouponAction`

Discount type/value are never updated: the coupon may already have redemptions (coupons.Repo.Update).

## coupon-table.tsx / create-coupon-dialog.tsx

### `formatDiscount`, `const currency = useCurrency()`

Discount amounts are minor units of the deployment currency (PAYMENTS_CURRENCY), not dollars.

## edit-coupon-dialog.tsx

### `EditCouponDialog`

`expires_at` is passed through unchanged; there is no expiry or start-date UI in create or edit.
