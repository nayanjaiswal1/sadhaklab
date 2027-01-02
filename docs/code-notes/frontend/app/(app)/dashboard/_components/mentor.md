# frontend/app/(app)/dashboard/_components/mentor

## mentor-data.ts

### loaders

Request-scoped with primitive args because React cache() keys on argument identity.

### `loadMentorGroups`

/api/groups needs view_results or mentoring.manage_batches and carries unresolved_count; others fall back to
/api/my/groups.
