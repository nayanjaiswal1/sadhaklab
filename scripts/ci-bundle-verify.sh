#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/kit-env.sh"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}/.."

BUNDLE_VERIFY_CACHE="${BUNDLE_VERIFY_CACHE-$HOME/.cache/mindforge-bundle-verify}"
record="${VERIFIED_IMAGES_FILE:-$HOME/.cache/mindforge-verified-lab-images}"
out="${1:-${OUT_DIR:-bundle-verify}}"
command -v docker >/dev/null || { echo "bundle verify: 'docker' is not installed on this host" >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "bundle verify: the docker daemon is not reachable" >&2; exit 1; }
PATH="$(bash scripts/ensure-go.sh):$PATH"
export PATH

docker network inspect mindforge-labs >/dev/null 2>&1 || docker network create mindforge-labs >/dev/null
rm -rf "$out"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
ids="$out/.images"
trap 'rm -f "$out/.mf" "$ids"' EXIT
(cd backend && go build -o "$out/.mf" ./cmd/mf)
checker="$(bash scripts/checker-id.sh)"
echo "bundle verify: checker id $checker"

# shellcheck source=lib-lab-images.sh
source scripts/lib-lab-images.sh
needed="$("$out/.mf" images --bundles content/bundles)"
: >"$ids"
for name in $(printf '%s\n' $needed mindforge/lab-debug:1 | LC_ALL=C sort -u); do
  started=$SECONDS
  id="$(lab_image_resolve "$name")"
  printf '%s %s\n' "$name" "$id" >>"$ids"
  echo "bundle verify: image $name is $id ($((SECONDS - started))s)"
done

failed=()
for dir in content/bundles/*/; do
  slug="$(basename "$dir")"
  echo "bundle verify: $slug"
  started=$SECONDS
  if ! "$out/.mf" verify --in "$dir" --out "$out/$slug.json" --image-ids "$ids" \
    ${BUNDLE_VERIFY_CACHE:+--cache "$BUNDLE_VERIFY_CACHE" --checker-id "$checker"}; then
    failed+=("$slug")
    echo "bundle verify: $slug FAILED" >&2
  fi
  echo "bundle verify: $slug done in $((SECONDS - started))s"
done

if ((${#failed[@]})); then
  echo "bundle verify: ${#failed[@]} failed: ${failed[*]}" >&2
  exit 1
fi

mkdir -p "$(dirname "$record")"
{
  lab_record_header
  cat "$ids"
} >"$record.tmp"
mv "$record.tmp" "$record"
echo "bundle verify: recorded the verified image ids in $record"
