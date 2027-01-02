#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
SEED_FILE="${PROJECT_ROOT}/backend/db/fixtures/dev_seed.sql"
CONTAINER="mindforge_postgres_dev"

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[seed]${NC}   $*"; }
success() { echo -e "${GREEN}[seed]${NC}   $*"; }
error()   { echo -e "${RED}[seed]${NC}   $*" >&2; exit 1; }

if [[ -f "${PROJECT_ROOT}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${PROJECT_ROOT}/.env"
  set +a
fi

POSTGRES_USER="${POSTGRES_USER:-mindforge}"
POSTGRES_DB="${POSTGRES_DB:-mindforge_dev}"

if ! docker inspect "$CONTAINER" &>/dev/null; then
  error "Container '$CONTAINER' is not running. Start it with: make dev-up"
fi

if [[ ! -f "$SEED_FILE" ]]; then
  error "Seed file not found: $SEED_FILE"
fi

info "Loading seed file: backend/db/fixtures/dev_seed.sql"
docker exec -i "$CONTAINER" psql \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB" \
  -v ON_ERROR_STOP=1 \
  < "$SEED_FILE" > /dev/null

success "Seed data loaded successfully."
info "Dev users (password: Admin123!):"
info "  admin@sadhaklab.in      → super_admin + org admin"
info "  orgadmin@sadhaklab.in   → org admin"
info "  instructor@sadhaklab.in → instructor"
info "  mentor@sadhaklab.in     → mentor"
info "  student@sadhaklab.in    → student"
