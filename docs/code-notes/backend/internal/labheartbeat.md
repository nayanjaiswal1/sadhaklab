# backend/internal/labheartbeat

## labheartbeat.go

### `package`
Heartbeats go to Redis and are flushed in batches (per-terminal UPDATEs cost too many writes and kept a
serverless DB awake). So `lab_sessions.last_active_at` lags by up to one flush; every idle threshold reading
it must be several intervals long.

### `removeIfUnchanged`
A heartbeat landing mid-flush survives to the next one.

### `Touch`
With no Redis or on a Redis error it writes Postgres directly, so a heartbeat is never lost.

### `Flush`
Safe to run concurrently: the timestamp only moves forward.
