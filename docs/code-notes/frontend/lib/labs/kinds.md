# frontend/lib/labs/kinds

## debug-mission.ts

### `MISSION_AUTO_SUBMIT_LEAD_SECONDS`

Server counterpart: `backend/internal/labs/mission.go`. Grading is a slow clean-room run and the server only accepts a
Check started before the deadline, so auto-submit fires early.

### `ACTIVITY_FLUSH_INTERVAL_MS`

The server has a 2s per-session cooldown.

### `ACTIVITY_DISCLOSURE`

Shown on briefing and result: it must list exactly what is recorded.

## debug-results.ts

### `parseCheckFailures`

Contract with graders: failure lines are `FAIL <check name>: <author message>` on stdout.

## debug.ts

### `DEBUG_WRITEUP_MAX_REVIEWS`, `DEBUG_WRITEUP_FILE`

Backend caps fresh reviews per session; the reviewer reads `INCIDENT.md` (`labkinds.DebugKind`).
