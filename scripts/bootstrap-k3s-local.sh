#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "$PROJECT_ROOT"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[INFO]${NC}  $*"; }
success() { echo -e "${GREEN}[OK]${NC}    $*"; }
warn()    { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error()   { echo -e "${RED}[ERROR]${NC} $*" >&2; exit 1; }

for cmd in rsync kubectl docker sudo curl helm; do
  command -v "$cmd" &>/dev/null || error "'$cmd' not found on PATH. Run: echo \$PATH — if /usr/bin or /bin is missing from it, check ~/.bashrc for a broken 'export PATH=' line (this has happened before: a trailing '\\' swallowing the next line's export)."
done
success "PATH looks sane (rsync/kubectl/docker/sudo/curl/helm all resolve)."

info "── Step 1/6: k3s cluster ──"
bash scripts/setup-k3s-local.sh

SYSBOX_READY=false
info "── Step 2/6: sysbox-runc RuntimeClass ──"
if command -v sysbox-runc &>/dev/null; then
  bash scripts/setup-sysbox-local.sh
  SYSBOX_READY=true
else
  warn "sysbox-runc not installed on this host — skipping. Nested-docker courses (e.g. \"docker\") will fail until it's installed: see github.com/nestybox/sysbox/releases, then re-run this script."
fi

info "── Step 3/6: build + import app images ──"
bash scripts/build-k3s-local-images.sh

info "── Step 4/6: push lab sandbox images ──"
bash scripts/push-lab-images.sh --bootstrap
LABS_IMAGE_REGISTRY="${REGISTRY:-localhost:5000}"

info "── Step 5/6: deploy ──"
bash scripts/deploy-k8s.sh dev

bash scripts/verify-k3s-local.sh

echo ""
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo -e "${GREEN}  Bootstrap complete and verified${NC}"
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo ""
echo "  App: https://${DOMAIN:-mindforge.127.0.0.1.nip.io} (accept the self-signed cert warning)"
[[ "$SYSBOX_READY" == true ]] && echo "  Nested-docker courses: verified working." || echo "  Nested-docker courses: NOT working yet (sysbox not installed)."
echo "  Lab images pushed to: ${LABS_IMAGE_REGISTRY} — set LABS_IMAGE_REGISTRY=${LABS_IMAGE_REGISTRY}"
echo "  in backend/.env (native hybrid dev) or k8s/chart/mindforge/values-dev.yaml (config:)"
echo "  (in-cluster backend), then restart it, if not already set."
echo ""
