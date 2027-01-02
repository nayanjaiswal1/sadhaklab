# frontend/app/(app)/courses/[slug]

## purchase-course-button.tsx

### `PurchaseCourseButton`

Starting checkout never grants access: the gateway confirms by webhook and only purchase-status (polled on
checkout/return) says "you're in". The checkout actions live in lib/mentoring/actions.ts because the mentoring domain
owns purchases (paid courses open a mentor ticket).

### coupon code

Any code left in the box is sent, applied or not, so the student is never silently charged full price; the server
re-validates it.
