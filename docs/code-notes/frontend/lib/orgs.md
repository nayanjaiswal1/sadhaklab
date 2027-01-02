# frontend/lib/orgs

## assignments.ts

### `dueFromDateInput`

Due means the end of the picked day in the browser's timezone.

## pending-invites.ts

### `countPendingInvites`

Outside any component so the render-purity lint does not see the clock read.

## sso-providers.ts

### `SSO_PROVIDERS`

`available: false` means no login flow exists; shown disabled and the API refuses it.

## types.ts

### `ScimConfig`

The secret is returned only by the response that creates the token.
