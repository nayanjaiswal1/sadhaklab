#!/usr/bin/env bash

alert_on_failure() {
  local exit_code=$?
  local script_name="$1"
  [[ -n "${BACKUP_ALERT_WEBHOOK:-}" ]] || exit "$exit_code"
  local payload
  payload="$(printf '{"text":"[mindforge] %s failed on %s (exit %d). Check logs on the server."}' \
    "$script_name" "$(hostname)" "$exit_code")"
  curl -fsS -m 10 -X POST -H 'Content-Type: application/json' \
    -d "$payload" "$BACKUP_ALERT_WEBHOOK" >/dev/null 2>&1 || true
  exit "$exit_code"
}
