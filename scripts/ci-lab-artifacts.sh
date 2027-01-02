#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/kit-env.sh"

command -v docker >/dev/null || { echo "Lab artifacts: 'docker' is not installed on $(hostname)" >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "Lab artifacts: the docker daemon is not reachable by $(id -un) on $(hostname)" >&2; exit 1; }

PATH="$(bash scripts/ensure-go.sh):$PATH"
export PATH

docker network inspect mindforge-labs >/dev/null 2>&1 || docker network create mindforge-labs >/dev/null
reg="${LAB_STATE_REGISTRY:-}"
cache_ref="$reg/mindforge-lab-cache:latest"
push_state() { docker push -q "$1" >/dev/null || { sleep 5; docker push -q "$1" >/dev/null; } || echo "Lab artifacts: could not push $1 (continuing)" >&2; }
# shellcheck source=lib-lab-images.sh
source scripts/lib-lab-images.sh
: "${LAB_DEBUG_LAYERS:?LAB_DEBUG_LAYERS is not set}"
[ "$(lab_image_layers mindforge/lab-debug:1)" = "$LAB_DEBUG_LAYERS" ] ||
  { echo "Lab artifacts: mindforge/lab-debug:1 on $(hostname) is not the image the k3s host serves; refusing to verify on it" >&2; exit 1; }
rid="$(docker run --rm --entrypoint cat mindforge/lab-debug:1 /opt/mindforge/RUNTIME_ID | tr -d '[:space:]')"

cache="${LAB_CACHE_DIR:-$HOME/.cache/mindforge-lab-verify}"
mkdir -p "$cache"
if [ -z "$(ls -A "$cache")" ] && [ -n "$reg" ] && docker pull -q "$cache_ref" >/dev/null 2>&1; then
  cid="$(docker create "$cache_ref" true)"
  docker cp "$cid:/cache/." "$cache/" && echo "Lab artifacts: restored the verify cache from $cache_ref"
  docker rm "$cid" >/dev/null
fi
before="$(ls "$cache" | sort | sha256sum)"
rm -rf labset lab-cache-new lab-reports
mkdir -p lab-cache-new lab-reports
checker="$(bash scripts/checker-id.sh)"

(cd backend && go run ./cmd/coursegen blocks verify --parallel "${LAB_VERIFY_PARALLEL:-1}" --artifact ../labset \
  --cache "$cache" --prune --runtime-id "$rid" --checker-id "$checker" --report ../lab-reports/verify.json \
  --git-sha "${GIT_COMMIT:-}" --ci-build "${BUILD_NUMBER:-}")

ls "$cache" | grep -v '[.]tmp-' | while read -r e; do cp -a "$cache/$e" lab-cache-new/; done
if [ -n "$reg" ] && [ "$(ls "$cache" | sort | sha256sum)" != "$before" ]; then
  ctx="$(mktemp -d)"
  mkdir "$ctx/cache" && cp -a "$cache/." "$ctx/cache/"
  printf 'FROM scratch
COPY cache /cache
' > "$ctx/Dockerfile"
  docker build -q -t "$cache_ref" "$ctx" >/dev/null && push_state "$cache_ref"
  rm -rf "$ctx"
fi
echo "$rid" > lab-reports/runtime-id
rm -rf labset
