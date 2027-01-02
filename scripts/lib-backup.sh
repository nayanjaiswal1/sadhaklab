#!/usr/bin/env bash

BACKEND_CONTAINER="${BACKEND_CONTAINER:-mindforge_backend_prod}"

record_run() {
  printf '%s\n' "INSERT INTO backup_runs (kind, status, detail) VALUES (:'kind', :'status', :'detail');" \
    | docker exec -i "$PG_CONTAINER" psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
      -v kind="$1" -v status="$2" -v detail="${3:-}" >/dev/null
}

live_erased_ids() {
  docker exec "$BACKEND_CONTAINER" /app/server erased-ids 2>/dev/null | sort -u
}
