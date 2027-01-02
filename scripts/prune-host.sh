#!/usr/bin/env bash
set -euo pipefail
IMAGE_AGE="${PRUNE_IMAGE_AGE:-72h}"
CACHE_KEEP="${PRUNE_CACHE_KEEP:-30GB}"
TOOL_CACHE_DAYS="${PRUNE_TOOL_CACHE_DAYS:-14}"
JOURNAL_MAX="${PRUNE_JOURNAL_MAX:-200M}"
CACHE_DIRS="${PRUNE_CACHE_DIRS:-$HOME/.cache/go-build $HOME/.cache/pip $HOME/.npm/_cacache /home/gh-runner/.cache}"
GO_CACHE_MAX_GB="${PRUNE_GO_CACHE_MAX_GB:-15}"
GO_CACHES="${PRUNE_GO_CACHES:-/root/.cache/go-build /home/*/.cache/go-build}"
have_docker() { command -v docker >/dev/null && docker info >/dev/null 2>&1; }
KEEP_DIRS=(-name mindforge-go -o -name mindforge-bundle-verify -o -name 'mindforge-lab-verify*')
KEEP_IMAGES='(^|/)mindforge/lab-'
[[ "$IMAGE_AGE" =~ ^[0-9]+h$ ]] || { echo "PRUNE_IMAGE_AGE must be whole hours, like 72h" >&2; exit 2; }

exec 9>"${PRUNE_LOCK:-/tmp/mindforge-prune.lock}"
flock -n 9 || { echo "another prune is running"; exit 0; }
if pgrep -f "docker (buildx )?build" >/dev/null; then echo "a docker build is running; skipping"; exit 0; fi

stale_images() {
  local cutoff ref created
  cutoff=$(( $(date +%s) - ${IMAGE_AGE%h} * 3600 ))
  docker images --format '{{.Repository}}:{{.Tag}}|{{.CreatedAt}}' | while IFS='|' read -r ref created; do
    [[ "$ref" == *'<none>'* || "$ref" =~ $KEEP_IMAGES ]] && continue
    if (( $(date -d "${created% *}" +%s) < cutoff )); then echo "$ref"; fi
  done
}

trim_go_cache() {
  find "$1" -type f -printf '%T@ %s %p
' 2>/dev/null | sort -rn |
    awk -v cap="$(( GO_CACHE_MAX_GB * 1024 * 1024 * 1024 ))" '{ t += $2; if (t > cap) { sub(/^[^ ]+ [^ ]+ /, ""); printf "%s%c", $0, 0 } }' |
    xargs -0r rm -f -- || true
}

prune_files() {
  local as=()
  if [[ ! -O "$1" ]] && sudo -n true 2>/dev/null; then as=(sudo -n); fi
  { "${as[@]}" find "$1" -type d \( "${KEEP_DIRS[@]}" \) -prune -o -type f -mtime "+$TOOL_CACHE_DAYS" -print0 2>/dev/null || true; } |
    if [[ "$2" == delete ]]; then "${as[@]}" xargs -0r rm -f -- || true; else tr '\0' '\n' | sed 's/^/would delete file /'; fi
}

echo "== $(date -Is) disk before: $(df --output=pcent / | tail -1 | tr -d ' ')"
if [[ "${1:-}" != --apply ]]; then
  if have_docker; then docker system df; stale_images | sed 's/^/would remove image /'; else echo "docker unreachable: docker steps skipped"; fi
  for d in $CACHE_DIRS; do if [[ -d "$d" ]]; then prune_files "$d" list; fi; done
  for d in $GO_CACHES; do if [[ -d "$d" ]]; then echo "go cache $d: $(du -sh "$d" | cut -f1) (cap ${GO_CACHE_MAX_GB}G)"; fi; done
  echo "dry run: pass --apply to delete"
  exit 0
fi

if have_docker; then
  docker container prune -f --filter "until=${IMAGE_AGE}"
  stale_images | while read -r ref; do docker rmi "$ref" || true; done
  docker image prune -f --filter "until=${IMAGE_AGE}"
  docker builder prune -f --max-used-space "$CACHE_KEEP"
  docker volume prune -f
else
  echo "docker unreachable: docker steps skipped"
fi

for d in $CACHE_DIRS; do if [[ -d "$d" ]]; then prune_files "$d" delete; fi; done
for d in $GO_CACHES; do
  [[ -d "$d" ]] || continue
  if (( $(du -s --block-size=1G "$d" | cut -f1) > GO_CACHE_MAX_GB )); then
    trim_go_cache "$d"
    echo "go cache $d over ${GO_CACHE_MAX_GB}G: trimmed to $(du -sh "$d" | cut -f1)"
  fi
done
find /tmp -maxdepth 1 -name "go-build*" -mmin +360 -exec rm -rf {} + 2>/dev/null || true
fstrim / 2>/dev/null || true
sudo -n journalctl --vacuum-size="$JOURNAL_MAX" 2>/dev/null || echo "journal vacuum skipped (needs passwordless sudo)"
echo "== disk after: $(df --output=pcent / | tail -1 | tr -d ' ')"
