#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
FIXTURES_DIR="${PROJECT_ROOT}/backend/db/fixtures"
CONTAINER="mindforge_postgres_dev"

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[seed-courses]${NC}   $*"; }
success() { echo -e "${GREEN}[seed-courses]${NC}   $*"; }
error()   { echo -e "${RED}[seed-courses]${NC}   $*" >&2; exit 1; }

env_get() { grep -m1 "^$1=" "${PROJECT_ROOT}/.env" 2>/dev/null | cut -d= -f2- || true; }
POSTGRES_USER="${POSTGRES_USER:-$(env_get POSTGRES_USER)}"; POSTGRES_USER="${POSTGRES_USER:-mindforge}"
POSTGRES_DB="${POSTGRES_DB:-$(env_get POSTGRES_DB)}"; POSTGRES_DB="${POSTGRES_DB:-mindforge_dev}"

if [[ "${SEED_TARGET:-docker}" == "k8s" ]]; then
  psql_load() {
    kubectl -n mindforge cp "$1" postgres-0:/tmp/seed.sql >/dev/null
    kubectl -n mindforge exec postgres-0 -- sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -q -f /tmp/seed.sql; rc=$?; rm -f /tmp/seed.sql; exit $rc' >/dev/null
  }
else
  if ! docker inspect "$CONTAINER" &>/dev/null; then
    error "Container '$CONTAINER' is not running. Start it with: make dev-up"
  fi
  psql_load() {
    docker exec -i "$CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 < "$1" > /dev/null
  }
fi

if [[ "${SEED_TARGET:-docker}" == "k8s" ]]; then
  info "Loading platform author: backend/db/fixtures/platform-author.sql"
  psql_load "${FIXTURES_DIR}/platform-author.sql"
fi

[[ -f "${FIXTURES_DIR}/lab-blocks.generated.sql" ]] || error "lab-blocks.generated.sql comes from the private content repo: run bash scripts/content-sync.sh first"
info "Loading fixture: backend/db/fixtures/lab-blocks.generated.sql"
psql_load "${FIXTURES_DIR}/lab-blocks.generated.sql"

info "Publishing content bundles: mf publish --all --bootstrap"
TARGET="${SEED_TARGET:-docker}" BLOCKS_VERIFIED="${MF_BLOCKS_VERIFIED:-}" bash "${SCRIPT_DIR}/content-publish.sh" \
  || error "mf publish failed; the fixtures that build on the courses were not loaded"
if [[ "${DRY_RUN:-}" == 1 ]]; then
  success "Dry run: publish would succeed; later fixtures were not loaded."
  exit 0
fi

FAILED=()
for extra in system-design-roadmaps.sql leetcode-150-roadmap.sql course-post-seed.sql path_icons.sql; do
  info "Loading fixture: backend/db/fixtures/${extra}"
  psql_load "${FIXTURES_DIR}/${extra}" || FAILED+=("$extra")
done

[[ ${#FAILED[@]} -eq 0 ]] || error "Fixtures failed to load (the rest were loaded): ${FAILED[*]}"
success "Course content loaded successfully."
