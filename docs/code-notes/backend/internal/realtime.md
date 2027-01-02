# backend/internal/realtime

## hub.go

`push` drops an event when a tab's buffer is full: events only say "refetch", so a later one does the same job.
See `docs/collab/live-and-cohort-features.md`.
