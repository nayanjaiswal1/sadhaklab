# frontend/app/(app)/paths/[slug]

## page.tsx

### `GuestPathPage`
Signed-out visitors see only public paths; anything else keeps the login wall.

### `PathDetailPage`
A `getPathItems` failure (unreadable slug) is swallowed so `notFound()` still wins.
