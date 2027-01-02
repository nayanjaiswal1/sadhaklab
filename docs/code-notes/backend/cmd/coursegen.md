# backend/cmd/coursegen

## blocks.go

### `runBlocksSync`

Writes SQL (`db/fixtures/lab-blocks.generated.sql`, loaded by `scripts/db-seed-courses.sh`), never to the DB.
Defaults assume invocation from `backend/`.

## blocks_import.go

### `runBlocksImport`

`-` reads the labset as a tar on stdin, so a deploy can stream it into the backend pod:
`tar -C labset -cf - . | kubectl exec -i deploy/backend -- /app/coursegen blocks import --expect-runtime-id ID -`.
Credentials are the backend's own (`DATABASE_URL`, `MINIO_*`, optional `backend/.env` that never overrides).

## blocks_verify.go

### `cacheEntryName`

A cached pass holds only for this recipe hash, on this lab runtime, judged by this checker
(`scripts/checker-id.sh`). A change to any of the three re-verifies.

### `writeCacheEntry`

Written atomically, so a crashed run leaves no half-written entry that later runs would trust.

### `pruneCache`

Removes entries no current recipe uses. Only safe after a run covering every platform recipe, otherwise the
entries of recipes left out of the run are lost.
