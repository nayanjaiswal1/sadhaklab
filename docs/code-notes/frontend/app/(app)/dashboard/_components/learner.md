# frontend/app/(app)/dashboard/_components/learner

## learner-data.ts

### `REVISION_SCAN_LIMIT`

ponytail: revisions are counted over at most this many tracked paths (one items fetch each); add a backend
due-revisions count when learners track more.

### `loadToday`

Uses the learner's saved timezone, the zone /api/activity buckets days in.

### `upcomingEvents`

Virtual events are dropped: they are assessment windows already covered by upcoming assessments.
