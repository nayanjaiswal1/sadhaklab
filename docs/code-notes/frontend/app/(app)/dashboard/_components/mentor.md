# frontend/app/(app)/dashboard/_components/mentor

Design notes moved out of code comments. Keyed by file and the line of code each note sat above.
Update the entry when you change the code it describes.

## mentor-data.ts

### `const ANALYTICS_GROUP_LIMIT = 6;`

Every mentoring section reads through these request-scoped loaders, so the
sections share one fetch per resource. Args are
primitives because React cache() keys on argument identity.

### `canResults: boolean;`

assessments.view_results: group progress and analytics.

### `canListGroups: boolean;`

May call /api/groups (view_results or mentoring.manage_batches).

### `export const loadMentorGroups = cache(async (canList: boolean): Promise<MentorGroup[]> ...`

/api/groups carries unresolved_count; mentors without a list permission fall back to /api/my/groups.

### `needsOutcome: past.filter((s) => mine(s) && s.status === "scheduled"),`

A scheduled session whose end has passed still needs completed / no-show.

### `export function checkInStudents(`

Students in the mentor's active groups with no activity for 7 days, longest idle first.
