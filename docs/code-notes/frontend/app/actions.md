# frontend/app/actions

## account-actions.ts

### `switchAccountAction`
Uses raw `fetch`: `resolveLoginDestination` needs the `Response` and body. Per-account landing cookies are
deleted so they do not follow into the other account.

## assignment-actions.ts

### `deleteAssignmentAction`
Removes the requirement only; recipients stay enrolled with their progress.

## view-as-actions.ts

### `startViewAsAction`
Read-only view of a user, platform owner only.
