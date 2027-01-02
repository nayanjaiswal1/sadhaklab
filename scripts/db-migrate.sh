#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
MIGRATIONS_DIR="${PROJECT_ROOT}/backend/db/migrations"
CONTAINER="${DB_CONTAINER:-mindforge_postgres_dev}"
ENV_FILE="${DB_ENV_FILE:-${PROJECT_ROOT}/.env}"

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[migrate]${NC} $*"; }
success() { echo -e "${GREEN}[migrate]${NC} $*"; }
error()   { echo -e "${RED}[migrate]${NC} $*" >&2; exit 1; }

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ENV_FILE"
  set +a
fi

POSTGRES_USER="${POSTGRES_USER:-mindforge}"
POSTGRES_DB="${POSTGRES_DB:-mindforge_dev}"

if ! docker inspect "$CONTAINER" &>/dev/null; then
  error "Container '$CONTAINER' is not running."
fi

psql_exec() {
  docker exec "$CONTAINER" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 "$@"
}

info "Ensuring schema_migrations table exists..."
psql_exec -c "
-- Column MUST stay 'version' to match the embedded Go runner in
-- backend/db/migrate.go, which runs on every backend boot against the same
-- table. If this script creates it as anything else, the backend crashes on
-- startup with 'column version does not exist'.
CREATE TABLE IF NOT EXISTS schema_migrations (
  version    TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ DEFAULT now()
);
" > /dev/null

applied=0
skipped=0

while IFS= read -r -d '' filepath; do
  filename="$(basename "$filepath")"

  [[ "$filename" == *.down.sql ]] && continue

  is_applied=$(psql_exec -t -c "SELECT COUNT(*) FROM schema_migrations WHERE version = '${filename}';" 2>/dev/null | tr -d '[:space:]')

  if [[ "$is_applied" == "1" ]]; then
    info "Skipping (already applied): $filename"
    skipped=$((skipped + 1))
    continue
  fi

  info "Applying: $filename"

  docker exec -i "$CONTAINER" psql \
    -U "$POSTGRES_USER" \
    -d "$POSTGRES_DB" \
    -v ON_ERROR_STOP=1 \
    < "$filepath" > /dev/null

  psql_exec -c "INSERT INTO schema_migrations (version) VALUES ('${filename}') ON CONFLICT DO NOTHING;" > /dev/null

  success "Applied: $filename"
  applied=$((applied + 1))
done < <(find "$MIGRATIONS_DIR" -maxdepth 1 -name "*.sql" ! -name "*.down.sql" -print0 | sort -z)

echo ""
success "Done. Applied: $applied, Skipped (already up-to-date): $skipped"
