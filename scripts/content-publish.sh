#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "$PROJECT_ROOT"
TARGET="${TARGET:-docker}"
STAGE=/tmp/mf-publish

die() { echo "[content-publish] $*" >&2; exit 1; }

verify_dir="${VERIFY_DIR:-}"
tmp_verify=""
if [[ -z "$verify_dir" ]]; then
  verify_dir="$(mktemp -d)"
  tmp_verify="$verify_dir"
  trap 'rm -rf "$tmp_verify"' EXIT
  bash scripts/ci-bundle-verify.sh "$verify_dir"
fi
[[ -d "$verify_dir" ]] || die "VERIFY_DIR '$verify_dir' is not a directory"

env_get() { grep -m1 "^$1=" "${PROJECT_ROOT}/.env" 2>/dev/null | cut -d= -f2- || true; }
urlenc() {
  local s="$1" o="" c h i
  for ((i = 0; i < ${#s}; i++)); do
    c="${s:i:1}"
    case "$c" in
      [a-zA-Z0-9.~_-]) o+="$c" ;;
      *) printf -v h '%%%02X' "'$c"; o+="$h" ;;
    esac
  done
  printf %s "$o"
}

if [[ "$TARGET" == "k8s" ]]; then
  in_backend() { ${KUBECTL:-kubectl} -n mindforge exec -i deploy/backend -- "$@"; }
  mf() { in_backend /app/mf "$@"; }
else
  CONTAINER="mindforge_backend_dev"
  docker inspect "$CONTAINER" &>/dev/null || die "Container '$CONTAINER' is not running. Start it with: make dev-up"
  pg_user="${POSTGRES_USER:-$(env_get POSTGRES_USER)}"; pg_user="${pg_user:-mindforge}"
  pg_db="${POSTGRES_DB:-$(env_get POSTGRES_DB)}"; pg_db="${pg_db:-mindforge_dev}"
  pg_pass="${POSTGRES_PASSWORD:-$(env_get POSTGRES_PASSWORD)}"
  db_url="postgres://$(urlenc "$pg_user"):$(urlenc "$pg_pass")@postgres:5432/$(urlenc "$pg_db")?sslmode=disable"
  in_backend() { docker exec -i -e DATABASE_URL="$db_url" "$CONTAINER" "$@"; }
  mf() { in_backend sh -c 'cd /app && go run ./cmd/mf "$@"' _ "$@"; }
fi

put() {
  in_backend sh -c 'rm -rf "$1" && mkdir -p "$1"' _ "$2"
  tar -C "$1" -cf - . | in_backend tar -xf - -C "$2"
}
cleanup() {
  in_backend rm -rf "$STAGE" >/dev/null 2>&1 || true
  if [[ -n "$tmp_verify" ]]; then rm -rf "$tmp_verify"; fi
}
trap cleanup EXIT

put content/bundles "$STAGE/bundles"
put "$verify_dir" "$STAGE/results"
if [[ "${BACKFILL_LEGACY:-}" == 1 ]]; then
  bf=(backfill --bundles "$STAGE/bundles" --all --pending --adopt-bundle)
  if [[ "${DRY_RUN:-}" == 1 ]]; then bf+=(--dry-run); else bf+=(--yes); fi
  mf "${bf[@]}"
fi
args=(publish --bundles "$STAGE/bundles" --all --bootstrap --verify-result "$STAGE/results")
[[ "${BLOCKS_VERIFIED:-}" == 1 ]] && args+=(--blocks-verified)
if [[ -n "${SERVED_IMAGES:-}" ]]; then
  in_backend sh -c 'cat >"$1"' _ "$STAGE/served-images" <"$SERVED_IMAGES"
  args+=(--served-images "$STAGE/served-images")
fi
if [[ "${DRY_RUN:-}" == 1 ]]; then args+=(--dry-run); else args+=(--yes); fi
mf "${args[@]}"
