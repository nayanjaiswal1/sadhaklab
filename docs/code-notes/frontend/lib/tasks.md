# frontend/lib/tasks

## client.ts

### `tasksApi`

The one data-access file for What Now?. Calls are same-origin `/api/tasks/...` so the httpOnly cookie session applies.
Where Next serves `/api`, `app/api/tasks/[...path]/route.ts` forwards them; behind the k8s gateway `/api` goes straight
to the backend.

## day-math.ts

### `MINUTES_PER_SLOT`

Duplicates a subset of `app/(app)/calendar/calendar-math.ts` on purpose: that file is route-colocated.
