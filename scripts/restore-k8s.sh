#!/usr/bin/env bash
set -euo pipefail

info() { echo "[restore] $*"; }
fail() { echo "[restore] $*" >&2; exit 1; }

[[ $# -eq 2 && "$1" =~ ^[a-z0-9-]+$ ]] || fail "usage: $0 <namespace> <dump-file|latest>"
K8S_NS="$1"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib-backup-k8s.sh
source "$SCRIPT_DIR/lib-backup-k8s.sh"

dir="${BACKUP_DIR:-$HOME/mindforge-db-backups}"
apps=(labproxy frontend backend)
stamp="$(date +%Y%m%d%H%M%S)"
declare -A replicas
stopped=false
swapped=false
incoming=""

kube() { kubectl -n "$K8S_NS" "$@"; }

scale_up() {
  kube scale deployment/"$1" --replicas="${replicas[$1]}" >/dev/null && kube rollout status deployment/"$1" --timeout=10m
}

cleanup() {
  local code=$?
  trap - EXIT
  if [[ $code -ne 0 ]]; then
    if $swapped; then
      echo "[restore] FAILED after the switch: the restored data is live, the earlier data is in database ${kept}." >&2
      echo "[restore] Check the backend, run the erasures below, then scale up: ${apps[*]}" >&2
      echo "[restore]   kubectl -n ${K8S_NS} exec -i deployment/backend -c backend -- /app/server reerase < ${ledger}" >&2
    else
      echo "[restore] FAILED before the switch: the live data was not changed." >&2
      if $stopped; then
        for app in backend frontend labproxy; do scale_up "$app" || echo "[restore] could not start ${app} again" >&2; done
      fi
    fi
  fi
  if [[ -n "$incoming" ]] && ! $swapped; then
    k8s_psql postgres -c "DROP DATABASE IF EXISTS \"${incoming}\"" </dev/null >/dev/null 2>&1 || true
  fi
  exit "$code"
}
trap cleanup EXIT

kube get pod "$K8S_PG_POD" >/dev/null || fail "no $K8S_PG_POD in namespace $K8S_NS."
file="$2"
[[ "$file" != latest ]] || file="$(newest_dump "$dir")"
[[ -n "$file" && -s "$file" ]] || fail "dump '${file:-latest}' is missing or empty."
if [[ "$file" == *.age && -z "${BACKUP_AGE_IDENTITY:-}" ]]; then
  fail "$file is encrypted; set BACKUP_AGE_IDENTITY to the age private key file."
fi

read_dump() {
  if [[ "$file" == *.age ]]; then age -d -i "$BACKUP_AGE_IDENTITY" "$file" | gunzip -c; else gunzip -c "$file"; fi
}

info "Checking $file"
ending="$(read_dump | tail -n 8)" || fail "$file cannot be read; it is damaged."
[[ "$ending" == *"PostgreSQL database dump complete"* ]] || fail "$file is cut off: pg_dump's last line is missing."

live="$(k8s_psql - -c 'SELECT current_database()' </dev/null)"
[[ "$live" =~ ^[a-z_][a-z0-9_]*$ ]] || fail "unexpected database name: $live"
kept="${live}_before_${stamp}"
ledger="$dir/erased-${stamp}.ids"

echo
echo "  cluster    $(kubectl config current-context)"
echo "  namespace  $K8S_NS"
echo "  database   $live ($(k8s_psql - -c 'SELECT pg_size_pretty(pg_database_size(current_database()))' </dev/null))"
echo "  dump       $file ($(du -h "$file" | cut -f1))"
echo
echo "Everything written after this dump disappears from the site, and the site is down for a few minutes."
read -r -p "Type '${K8S_NS}/${live}' to replace the live data: " typed || true
[[ "${typed:-}" == "${K8S_NS}/${live}" ]] || fail "not confirmed; nothing was changed."

info "Loading the dump beside the live database"
incoming="${live}_restore_${stamp}"
k8s_psql postgres -c "CREATE DATABASE \"${incoming}\"" </dev/null
loaded="$({ read_dump; echo; echo "SELECT 'loaded ' || (count(*) > 0) FROM public.users;"; } | k8s_psql "$incoming" --single-transaction | tail -n 1)"
[[ "$loaded" == "loaded true" ]] || fail "the dump did not load completely or has no users."

info "Saving the list of erased accounts"
mkdir -p "$dir"
if [[ -n "${ERASURE_LEDGER:-}" ]]; then
  ids="$(cat "$ERASURE_LEDGER")"
else
  ids="$(kube exec deployment/backend -c backend -- /app/server erased-ids)" \
    || fail "the backend cannot list erased accounts. Set ERASURE_LEDGER to a file of their ids (/dev/null if there are none)."
fi
{ grep -oiE '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}' <<<"$ids" || true; } | sort -u >"$ledger"
info "$(wc -l <"$ledger" | tr -d ' ') erased account(s) saved in $ledger"

for app in "${apps[@]}"; do
  replicas[$app]="$(kube get deployment "$app" -o 'jsonpath={.spec.replicas}')"
  [[ "${replicas[$app]}" =~ ^[1-9][0-9]*$ ]] || replicas[$app]=1
done
info "Stopping ${apps[*]}"
stopped=true
for app in "${apps[@]}"; do kube scale deployment/"$app" --replicas=0 >/dev/null; done
for app in "${apps[@]}"; do kube wait --for=delete pod -l app="$app" --timeout=5m; done

info "Dumping the current data first"
K8S_NS="$K8S_NS" BACKUP_DIR="$dir" BACKUP_KEEP=100000 bash "$SCRIPT_DIR/backup-db.sh"

info "Switching databases"
k8s_psql postgres -v live="$live" -v incoming="$incoming" -v kept="$kept" >/dev/null <<'SQL'
SELECT pg_terminate_backend(pid, 5000) FROM pg_stat_activity WHERE datname IN (:'live', :'incoming') AND pid <> pg_backend_pid();
BEGIN;
ALTER DATABASE :"live" RENAME TO :"kept";
ALTER DATABASE :"incoming" RENAME TO :"live";
COMMIT;
SQL
swapped=true

info "Starting the backend (it applies newer migrations)"
scale_up backend
info "Erasing again the accounts erased since the dump"
kube exec -i deployment/backend -c backend -- /app/server reerase <"$ledger"
scale_up frontend
scale_up labproxy

info "Restored from $file."
info "The earlier data is kept in database ${kept}. Once the site is checked, free the space with:"
echo "  kubectl -n $K8S_NS exec $K8S_PG_POD -- sh -c 'psql -U \"\$POSTGRES_USER\" -d postgres -c \"DROP DATABASE ${kept}\"'"
