# frontend/app/auth/callback

## route.ts

### `OAUTH_NONCE_COOKIE`
Set by `backend/internal/auth/social.go`. Deleted whatever the outcome, so a link cannot be replayed.

### `appUrl`
Redirect to the configured app origin, not `req.url`, which may be the container's internal host.

### `resolveLegalGateRedirect`
Same terms/privacy gate as password and passkey login; without it social sign-in skips re-acceptance.
