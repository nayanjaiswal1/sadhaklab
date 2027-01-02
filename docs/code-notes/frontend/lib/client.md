# frontend/lib/client

## account-sync.ts

### `CHANNEL_NAME`

One account is active per browser. A switch broadcasts so other tabs (and any call answered 409 for a stale
`X-Account-Id`) show a blocking reload screen. The switching tab ignores its own broadcast and in-flight 409s.

### `manageOpen`

Module state because the dialog's trigger lives in a menu that unmounts on select.

## api.ts

### `refreshSession`

Sends `Content-Type: application/json` with no body: behind the public tunnel the empty body has no length, and kit's
`RequireJSON` then answers 415 for any other type. Parallel 401s share one refresh so the rotating token is spent once.

### `csrfToken`

`csrf_token` is deliberately not httpOnly (double-submit cookie).

### `apiFetch`

Must stay same-origin `/api/...` (rewritten by `next.config.ts`): the SameSite=Lax auth cookie is first-party to the
frontend, so a direct fetch to `NEXT_PUBLIC_API_URL` gets 401.

## report-error.ts

### `ReportableError`

Send only message, stack, digest, pathname (no query string) and build; no user data, cookies or tokens. Reporting
must never throw.
