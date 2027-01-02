#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
MIGRATIONS_DIR="${PROJECT_ROOT}/backend/db/migrations"

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[create]${NC} $*"; }
success() { echo -e "${GREEN}[create]${NC} $*"; }
error()   { echo -e "${RED}[create]${NC} $*" >&2; exit 1; }

if [[ $# -lt 1 ]] || [[ -z "$1" ]]; then
  error "Usage: $0 <migration_name>"
  error "Example: $0 add_courses"
fi

NAME="$1"

NORMALIZED_NAME="$(echo "$NAME" | tr '[:upper:]' '[:lower:]' | tr ' -' '_' | tr -cd '[:alnum:]_')"

if [[ -z "$NORMALIZED_NAME" ]]; then
  error "Migration name '$NAME' is invalid after normalization. Use alphanumeric characters and underscores."
fi

LAST_NUM=0
while IFS= read -r -d '' filepath; do
  filename="$(basename "$filepath")"
  if [[ "$filename" =~ ^([0-9]+)_ ]]; then
    num="${BASH_REMATCH[1]}"
    num_int=$((10#$num))
    if [[ $num_int -gt $LAST_NUM ]]; then
      LAST_NUM=$num_int
    fi
  fi
done < <(find "$MIGRATIONS_DIR" -maxdepth 1 -name "*.sql" ! -name "*.down.sql" -print0 2>/dev/null)

NEXT_NUM=$((LAST_NUM + 1))
PADDED_NUM=$(printf "%03d" "$NEXT_NUM")

UP_FILE="${MIGRATIONS_DIR}/${PADDED_NUM}_${NORMALIZED_NAME}.sql"
DOWN_FILE="${MIGRATIONS_DIR}/${PADDED_NUM}_${NORMALIZED_NAME}.down.sql"

if [[ -f "$UP_FILE" ]]; then
  error "Migration file already exists: $UP_FILE"
fi

cat > "$UP_FILE" <<EOF
-- ═════════════════════════════════════════════════════════════════════════
-- Migration ${PADDED_NUM} — ${NORMALIZED_NAME}
-- ═════════════════════════════════════════════════════════════════════════

EOF

cat > "$DOWN_FILE" <<EOF
-- ═════════════════════════════════════════════════════════════════════════
-- Migration ${PADDED_NUM} — ${NORMALIZED_NAME} (rollback)
-- ═════════════════════════════════════════════════════════════════════════

EOF

success "Created migration pair:"
info "  UP:   backend/db/migrations/${PADDED_NUM}_${NORMALIZED_NAME}.sql"
info "  DOWN: backend/db/migrations/${PADDED_NUM}_${NORMALIZED_NAME}.down.sql"
echo ""
info "Edit both files, then run: make migrate"
