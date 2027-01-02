#!/usr/bin/env bash
set -euo pipefail
# shellcheck source=lib-backup-k8s.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib-backup-k8s.sh"
dir="${BACKUP_DIR:-$HOME/mindforge-db-backups}"
keep="${BACKUP_KEEP:-7}"
mkdir -p "$dir"
ext="sql.gz"; [[ -n "${BACKUP_AGE_RECIPIENT:-}" ]] && ext="sql.gz.age"
out="$dir/pg-$(date +%Y%m%d-%H%M%S).$ext"
tmp="$out.partial"
pg_present=false
finish() {
  local code=$?
  rm -f "$tmp"
  if [[ $code -ne 0 ]] && $pg_present; then
    record_run_k8s backup failed "pg_dump to $dir failed" || echo "could not record the failed backup in backup_runs" >&2
  fi
}
trap finish EXIT
if ! kubectl -n "$K8S_NS" get pod "$K8S_PG_POD" >/dev/null 2>&1; then
  echo "no in-cluster $K8S_PG_POD (first deploy or external database); nothing to back up"
  exit 0
fi
pg_present=true
for attempt in 1 2 3; do
  if kubectl -n "$K8S_NS" exec "$K8S_PG_POD" -- sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner -Z 6' | if [[ -n "${BACKUP_AGE_RECIPIENT:-}" ]]; then age -r "$BACKUP_AGE_RECIPIENT"; else cat; fi > "$tmp"; then break; fi
  if [[ -z "${BACKUP_AGE_RECIPIENT:-}" ]] && gzip -t "$tmp" 2>/dev/null && gunzip -c "$tmp" | tail -n 8 | grep -q "PostgreSQL database dump complete"; then echo "pg_dump complete despite exec stream reset" >&2; break; fi
  [[ $attempt -lt 3 ]] || { echo "pg_dump failed after $attempt attempts" >&2; exit 1; }
  echo "pg_dump attempt $attempt failed; retrying" >&2; sleep 5
done
[[ -s "$tmp" ]] || { echo "backup is empty" >&2; exit 1; }
mv "$tmp" "$out"
ls -1t "$dir"/pg-*.sql.gz* | tail -n +$((keep + 1)) | xargs -r rm -f
echo "database backup: $out ($(du -h "$out" | cut -f1))"
record_run_k8s backup ok "$(basename "$out")" || echo "backup taken, but not recorded in backup_runs (table missing before the first migration?)" >&2
