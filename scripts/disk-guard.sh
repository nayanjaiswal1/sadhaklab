#!/usr/bin/env bash
set -euo pipefail
LIMIT="${DISK_GUARD_PCT:-85}"
used() { df --output=pcent / | tail -1 | tr -dc '0-9'; }
before="$(used)"
if (( before <= LIMIT )); then echo "disk guard: / is ${before}% used (limit ${LIMIT}%), nothing to do"; exit 0; fi
echo "disk guard: / is ${before}% used (limit ${LIMIT}%), pruning unused Docker volumes and build cache"
docker volume prune -f
docker builder prune -f --keep-storage "${PRUNE_BUILD_CACHE_KEEP:-10GB}"
after="$(used)"
echo "disk guard: / is ${after}% used"
(( after <= LIMIT )) || { echo "disk guard: still above ${LIMIT}%; free space (scripts/prune-host.sh --apply) before deploying" >&2; exit 1; }
