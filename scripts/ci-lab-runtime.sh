#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib-lab-images.sh
source "${SCRIPT_DIR}/lib-lab-images.sh"
record="${VERIFIED_IMAGES_FILE:?VERIFIED_IMAGES_FILE is not set}"
debug_image="mindforge/lab-debug:1"
die() {
  echo "ci-lab-runtime: $*" >&2
  exit 1
}

if [[ "${1:-}" == recorded ]]; then
  lab_record_current "$record" || die "$record is missing or not for this commit's lab-images/ and content/bundles trees: run scripts/ci-bundle-verify.sh"
  debug=""
  while read -r name id <&3; do
    [[ -n "$name" && "$name" != \#* ]] || continue
    if ! docker image inspect "$id" &>/dev/null; then
      ref="${REGISTRY:-localhost:5000}/$name"
      served="$(lab_image_served_id "$ref")" || die "cannot check $name"
      [[ "$served" == "$id" ]] || die "the verified $name ($id) is neither in local docker nor served: run scripts/ci-bundle-verify.sh"
      docker pull -q "$ref" >/dev/null || die "cannot pull $ref"
    fi
    if [[ "$name" == "$debug_image" ]]; then debug="$id"; fi
  done 3<"$record"
  [[ -n "$debug" ]] || die "$record names no $debug_image"
  echo "$debug"
  exit 0
fi
[[ -z "${1:-}" ]] || die "unknown argument '$1'"

debug="$(lab_image_resolve "$debug_image")"
layers="$(lab_image_layers "$debug")"
echo "layers=$layers"

stale=false
if lab_record_current "$record"; then
  while read -r name id <&3; do
    [[ -n "$name" && "$name" != \#* ]] || continue
    resolved="$(lab_image_resolve "$name")" || resolved=""
    [[ "$resolved" == "$id" ]] || stale=true
  done 3<"$record"
else
  stale=true
fi
echo "bundles_stale=$stale"

cache="${LAB_VERIFY_CACHE:?LAB_VERIFY_CACHE is not set}"
mkdir -p "$cache"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
missing=false
LAB_IMAGE="$debug" bash "${SCRIPT_DIR}/import-lab-artifacts.sh" --target k8s --from-cache "$cache" --assemble-only "$tmp/labset" >&2 || missing=true
echo "labs_missing=$missing"
