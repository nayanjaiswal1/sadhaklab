#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
CONTAINER="mindforge_postgres_dev"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[reset]${NC}  $*"; }
success() { echo -e "${GREEN}[reset]${NC}  $*"; }
warn()    { echo -e "${YELLOW}[reset]${NC}  $*"; }
error()   { echo -e "${RED}[reset]${NC}  $*" >&2; exit 1; }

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

warn "This will DROP the '$POSTGRES_DB' database and recreate it. All data will be lost."
warn "Press Enter to continue or Ctrl+C to abort."
read -r

info "Dropping database '$POSTGRES_DB'..."
docker exec "$CONTAINER" psql \
  -U "$POSTGRES_USER" \
  -d postgres \
  -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE IF EXISTS \"${POSTGRES_DB}\";" > /dev/null
success "Database dropped."

info "Creating database '$POSTGRES_DB'..."
docker exec "$CONTAINER" psql \
  -U "$POSTGRES_USER" \
  -d postgres \
  -v ON_ERROR_STOP=1 \
  -c "CREATE DATABASE \"${POSTGRES_DB}\";" > /dev/null
success "Database created."

info "Running migrations..."
bash "${SCRIPT_DIR}/db-migrate.sh"

info "Loading seed data..."
bash "${SCRIPT_DIR}/db-seed.sh"

echo ""
success "Database reset complete. Clean state with all migrations applied and seed data loaded."
