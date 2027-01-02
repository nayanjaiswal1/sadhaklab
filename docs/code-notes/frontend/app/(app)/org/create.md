# frontend/app/(app)/org/create

## create-org-form.tsx

### `idempotencyKey`
`useId` keeps one key per mounted dialog, so resends share it without impure `Date.now`/`Math.random` in render.
