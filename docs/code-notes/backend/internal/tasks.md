# backend/internal/tasks

No AI calls here: capture parsing is regex, scoring is a fixed table, stuck and breakdown answers are templates.

## repo.go

### `insertTask`
Does not write `depends_on` or `scheduled_start`; set them with `UpdateTask` (breakdown steps use
`InsertBreakdownStep`).

### `Repo.SweepDecayed`
No job: service calls run it lazily (inbox/planned tasks untouched 14 days become `decayed`).

## service.go

### `applyPatch`
Also set the exported `ScheduledStart`: only the repo scan fills it otherwise, and the PATCH response would omit the
new schedule (new calendar events landed in the backlog).

### `Service.GetDayPlan`
The day window is the client's midnight to midnight (`tzOffsetMin`, minutes east of UTC). A UTC window drops early
blocks in positive-offset zones.

### `Service.CreateLink`
No existence check on the link target; a deleted target leaves a dead chip. Source ownership is checked with
`GetTask`.

## repo_db_test.go

### `TestInsertAndUpdateScheduledStart`
pgx returns `timestamptz` in the host's local zone: compare instants, not RFC3339 strings.
