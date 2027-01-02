# frontend/app/(landing)

## layout.tsx

### `LandingLayout`
The signed-in redirect lives in the layout: it is not behind `loading.tsx`, so no landing chrome flashes first.
It resolves the user, not the cookie, or a stale token loops `/dashboard` -> `/login`.

## page.tsx

### data fetch
Public landing pages degrade to empty data, never crash, when the API is down or slow.
