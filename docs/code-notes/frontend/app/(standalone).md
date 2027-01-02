# frontend/app/(standalone)

## layout.tsx

### `StandaloneLayout`
Outside the app shell. The header is not sticky (pages have their own `top-0` toolbars); pages size to
`100dvh - var(--header-height)`. `proxy.ts` enforces auth; each page does its own entitlement guard.
