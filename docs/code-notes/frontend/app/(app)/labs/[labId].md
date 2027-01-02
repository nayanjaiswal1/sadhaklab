# frontend/app/(app)/labs/[labId]

## actions.ts

### `requestLabHintAction`

idempotencyKey is per (session, task, next level) so a double click cannot burn two hint levels.
