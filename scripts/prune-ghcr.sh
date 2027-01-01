#!/usr/bin/env bash
# scripts/prune-ghcr.sh — delete old app images from ghcr: keeps every version tagged vX.Y.Z or latest, and the KEEP
# newest of the others. Needs gh with a token that is admin on the packages. Lists only, unless --apply is given.
#   PACKAGE_OWNER=<user> bash scripts/prune-ghcr.sh [--apply] <package>...
# ponytail: untagged versions are left alone, they can be parts of a kept multi-part image; resolve the image indexes
# first if they ever take real space.
set -euo pipefail

apply=""
if [[ "${1:-}" == --apply ]]; then apply=1; shift; fi
[[ -n "${PACKAGE_OWNER:-}" && $# -gt 0 ]] || { echo "usage: PACKAGE_OWNER=<user> $0 [--apply] <package>..." >&2; exit 2; }
KEEP="${KEEP:-3}"
[[ "$KEEP" =~ ^[1-9][0-9]*$ ]] || { echo "KEEP must be a positive number, got '$KEEP'" >&2; exit 2; }

for package in "$@"; do
  api="/users/$PACKAGE_OWNER/packages/container/$package/versions"
  versions="$(gh api --paginate "$api?per_page=100" --jq '.[] | [.id, .created_at, (.metadata.container.tags | join(" "))] | @tsv')"
  old="$(awk -F'\t' '$3 != "" && (" " $3 " ") !~ / (v?[0-9]+\.[0-9]+\.[0-9]+[^ ]*|latest) /' <<<"$versions" |
    sort -t $'\t' -k2,2r | tail -n "+$((KEEP + 1))")"
  while IFS=$'\t' read -r id _ tags; do
    [[ -n "$id" ]] || continue
    if [[ -n "$apply" ]]; then
      gh api --method DELETE "$api/$id" >/dev/null || { echo "could not delete $package:$tags: this repo needs the Admin role in the package's settings (Manage Actions access)" >&2; exit 1; }
      echo "deleted $package:$tags"
    else
      echo "would delete $package:$tags"
    fi
  done <<<"$old"
done
