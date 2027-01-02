#!/usr/bin/env bash
set -euo pipefail
KEEP=30GB
used() { df --output=pcent / | tail -1 | tr -dc '0-9'; }
if [[ "${1:-}" == --if-above ]]; then
  [[ "${2:-}" =~ ^[0-9]+$ ]] || { echo "usage: $0 [--if-above PCT]" >&2; exit 2; }
  (( $(used) > $2 )) || exit 0
  KEEP=10GB
fi
exec 9>/run/mindforge-docker-prune.lock
flock -n 9 || { echo "another prune is running"; exit 0; }
KEEP="${PRUNE_BUILD_CACHE_KEEP:-$KEEP}"
echo "docker prune: / is $(used)% used"
docker volume prune -f
docker builder prune -f --keep-storage "$KEEP"
docker image prune -f
echo "docker prune: / is now $(used)% used"
