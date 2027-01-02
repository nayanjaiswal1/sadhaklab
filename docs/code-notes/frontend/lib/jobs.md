# frontend/lib/jobs

## jobs-page.ts

### `jobsToPage`

The jobs endpoints answer `{ jobs, next_cursor }` with `""` on the last page.

## types.ts

### `payload`

Null for scheduled (cron) jobs; check before reading fields.
