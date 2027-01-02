# backend/internal/coupons

## discount.go

### `DiscountCents`

The only place discount math happens: never trust a client-sent amount; preview and webhook confirmation both
recompute from the server's price. Floors in the customer's favour, in the smallest currency unit (paise).

## models.go

### package

Leaf package so both `mentoring` and `courses` can import it without a cycle.

### `ErrExhausted`, `ErrUserLimit`

Each refusal has its own API code (`courses.writeCouponError`). The per-user limit is `max_per_user`, counted under the
coupon row lock; migration 090 dropped UNIQUE(coupon_id, user_id).

## repo.go

### `setCourseIDsTx`

Checks every course id against `orgID`: `coupon_courses.course_id` only has a bare FK, so the DB would accept
another org's course.

### `Repo.ConsumeTx`

Call only after payment is confirmed, so an abandoned checkout burns nothing. The guarded UPDATE enforces the cap
without a check-then-write race. `ON CONFLICT`, not a caught unique violation: an error would abort the tx in which
the payment-confirm caller still has to enroll a student who paid.

### `ReleaseTx`

Undoes `ConsumeTx` on refund or dispute; idempotent.

### `Repo.Update`

The discount type/value is never editable: it would change the terms of purchases already made.

### `Repo.Delete`

Refused (`coupon_in_use`) while any redemption or purchase points at it: FKs would cascade redemptions away and null
`purchases.coupon_id`. `FOR UPDATE` also blocks a checkout inserting a purchase between check and delete.
