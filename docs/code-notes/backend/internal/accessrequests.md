# backend/internal/accessrequests

## handler.go

### `RegisterPublicRoutes`

Anonymous endpoint: `/api/public/` gives the per-IP public rate limit, captcha guards it, and the small auth body
cap applies.

### `submit`

Answers the same whether or not the email already has an account or request (no account probing).

## repo.go

### `PlatformQueuePath`

Mirrors `ROUTES.PLATFORM_ACCESS_REQUESTS` in `frontend/lib/routes.ts`.

### `Approve`

Invites into the default org via an `invite.bulk` job keyed on the request (approving twice cannot invite twice).
The inviter's role is checked here so it fails with a clear error, not in a retry loop.
