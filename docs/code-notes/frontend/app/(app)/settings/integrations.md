# frontend/app/(app)/settings/integrations

## actions.ts

### `importLeetcodeAction`
Security: the LeetCode session cookie passes through to the backend for one use; nothing stores it.

## page.tsx

### `canTrackPaths`
The LeetCode card writes path progress, so it needs `content.paths`, like the backend route.
