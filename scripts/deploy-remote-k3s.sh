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

TARGET="${1:-}"
[[ -n "$TARGET" ]] || error "Usage: $0 <user@host> [domain] [--force-clear-docker]"
shift

DOMAIN=""
DEPLOY_ENV="${DEPLOY_ENV:-dev}"
FORCE_CLEAR_DOCKER=false
for arg in "$@"; do
  case "$arg" in
    --force-clear-docker) FORCE_CLEAR_DOCKER=true ;;
    *) DOMAIN="$arg" ;;
  esac
done

command -v docker &>/dev/null || error "docker is not installed locally."

ssh_target() {
  local attempt rc
  for attempt in 1 2 3 4 5; do
    rc=0
    ssh -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 -o ServerAliveCountMax=4 -o TCPKeepAlive=yes "$TARGET" "$@" || rc=$?
    [[ $rc -ne 255 ]] && return $rc
    [[ $attempt -lt 5 ]] && sleep 3
  done
  return 255
}

info "Checking SSH key auth to ${TARGET}..."
ssh_target true 2>/dev/null || error "Passwordless SSH to ${TARGET} isn't set up. Run: ssh-copy-id ${TARGET}"
success "SSH key auth works."

if ssh_target sudo -n true 2>/dev/null; then
  info "Passwordless sudo already set up on ${TARGET} — skipping."
else
  warn "One-time fix: a sudoers.d drop-in granting this SSH user NOPASSWD:ALL (needed for k3s/sysbox setup and image import, none of which have a TTY to prompt on)."
  if [[ -n "${DEPLOY_SUDO_PASSWORD:-}" ]]; then
    SUDO_PW="$DEPLOY_SUDO_PASSWORD"
  else
    read -r -s -p "One-time sudo password for ${TARGET} (not stored; or set DEPLOY_SUDO_PASSWORD to skip this prompt): " SUDO_PW
    echo
  fi
  REMOTE_USER="${TARGET%@*}"
  echo "$SUDO_PW" | ssh_target "sudo -S -v" 2>/dev/null || error "sudo authentication failed."
  echo "$SUDO_PW" | ssh_target "sudo -S bash -c 'echo \"${REMOTE_USER} ALL=(ALL) NOPASSWD:ALL\" > /etc/sudoers.d/mindforge-deploy && chmod 440 /etc/sudoers.d/mindforge-deploy && visudo -cf /etc/sudoers.d/mindforge-deploy'" \
    || error "Failed to write /etc/sudoers.d/mindforge-deploy."
  unset SUDO_PW
  ssh_target sudo -n true 2>/dev/null || error "sudoers drop-in written but passwordless sudo still isn't working."
  success "Passwordless sudo configured."
fi

info "Transferring scripts/ + k8s/ to ${TARGET}:~/mindforge..."
TRANSFER_OK=false
for attempt in 1 2 3; do
  if tar -czf - scripts k8s | ssh -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 -o ServerAliveCountMax=4 -o TCPKeepAlive=yes \
      "$TARGET" "mkdir -p ~/mindforge && rm -rf ~/mindforge/scripts ~/mindforge/k8s && tar -xzf - -C ~/mindforge"; then
    TRANSFER_OK=true
    break
  fi
  warn "Transfer attempt ${attempt}/3 failed — retrying..."
  sleep 3
done
[[ "$TRANSFER_OK" == true ]] || error "Transfer to ${TARGET} failed after 3 attempts."
success "Transferred."

if [[ -z "$DOMAIN" ]]; then
  if ! ssh_target "systemctl is-active --quiet avahi-daemon" 2>/dev/null; then
    error "avahi-daemon isn't running on ${TARGET} — can't derive a stable mDNS domain. Pass one explicitly: $0 ${TARGET} <domain>"
  fi
  REMOTE_HOSTNAME="$(ssh_target hostname)"
  [[ -n "$REMOTE_HOSTNAME" ]] || error "Couldn't read ${TARGET}'s hostname."
  DOMAIN="mindforge.${REMOTE_HOSTNAME}.local"
  info "No domain given — using ${TARGET}'s mDNS name: ${DOMAIN}"
fi
success "Deploying with domain ${DOMAIN}."

if ssh_target "command -v sysbox-runc" &>/dev/null; then
  info "sysbox-runc already installed remotely — skipping."
else
  info "Installing sysbox-ce remotely..."
  ARCH="$(ssh_target "dpkg --print-architecture")"
  EXISTING="$(ssh_target "docker ps -aq" 2>/dev/null || true)"
  if [[ -n "$EXISTING" ]]; then
    if [[ "$FORCE_CLEAR_DOCKER" == true ]]; then
      warn "Removing existing docker containers on ${TARGET} (--force-clear-docker)."
      ssh_target "docker rm -f \$(docker ps -aq)" >/dev/null
    else
      ssh_target "docker ps -a"
      error "sysbox-ce's installer needs docker ps -a empty — see containers listed above on ${TARGET}. Re-run with --force-clear-docker to remove them, or clear them yourself first."
    fi
  fi
  SYSBOX_VERSION="v0.7.1"
  case "$ARCH" in
    amd64) DEB_SHA256="9d6d5484f980d0a17f86c492c1262015c2afb66280bdb97215b79fde6a0261c5" ;;
    arm64) DEB_SHA256="04ca894ae0b53f0fa54eaacc173ce40363c9a95ea5450f773716a84ef650a69b" ;;
    *) error "No pinned sysbox-ce checksum for arch ${ARCH}." ;;
  esac
  DEB_URL="https://github.com/nestybox/sysbox/releases/download/${SYSBOX_VERSION}/sysbox-ce_${SYSBOX_VERSION#v}.linux_${ARCH}.deb"
  ssh_target "curl -fsSL -o /tmp/sysbox-ce.deb '${DEB_URL}' && echo '${DEB_SHA256}  /tmp/sysbox-ce.deb' | sha256sum -c - && sudo apt-get install -y /tmp/sysbox-ce.deb" >/dev/null     || error "sysbox-ce install failed — check the deb exists for arch ${ARCH} at ${DEB_URL}."
  ssh_target "command -v sysbox-runc" &>/dev/null || error "sysbox-ce installed but sysbox-runc still not on PATH."
  success "sysbox-ce installed."
fi

info "Running cluster setup (k3s Gateway API + cert-manager)..."
ssh_target "cd ~/mindforge && KUBECONFIG=\$HOME/.kube/config bash scripts/setup-k3s-local.sh"
info "Running sysbox RuntimeClass wiring..."
ssh_target "cd ~/mindforge && KUBECONFIG=\$HOME/.kube/config bash scripts/setup-sysbox-local.sh"

info "Building app images locally (NEXT_PUBLIC_* baked in for https://${PUBLIC_HOST:-$DOMAIN})..."
BUILD_ONLY=1 DOMAIN="${PUBLIC_HOST:-$DOMAIN}" bash scripts/build-k3s-local-images.sh all
success "App images built locally."

MINIO_UPSTREAM="$(grep -oE 'minio/minio:[^ ]+' k8s/chart/mindforge/values.yaml | head -1)"
[[ -n "$MINIO_UPSTREAM" ]] || error "Couldn't read the minio image from k8s/chart/mindforge/values.yaml."
info "Pulling ${MINIO_UPSTREAM} and tagging as mindforge-minio:local..."
MINIO_IMPORT=true
PISTON_UPSTREAM="$(grep -oE 'ghcr.io/engineer-man/piston@sha256:[0-9a-f]+' k8s/chart/mindforge/values.yaml | head -1)"
[[ -n "$PISTON_UPSTREAM" ]] || error "Couldn't read the piston image from k8s/chart/mindforge/values.yaml."
if docker pull "$MINIO_UPSTREAM"; then
  docker tag "$MINIO_UPSTREAM" mindforge-minio:local
else
  warn "Pull failed — retagging ${MINIO_UPSTREAM} already present on ${TARGET}."
  ssh_target "sudo k3s ctr images tag --force docker.io/${MINIO_UPSTREAM} docker.io/library/mindforge-minio:local"     || error "Cannot pull ${MINIO_UPSTREAM} and ${TARGET} has no copy of it."
  MINIO_IMPORT=false
fi

import_image() {
  local image="$1" attempt ok=false
  for attempt in 1 2 3; do
    if docker save "$image" | ssh -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 -o ServerAliveCountMax=4 -o TCPKeepAlive=yes \
        "$TARGET" "sudo k3s ctr images import -"; then
      ok=true
      break
    fi
    warn "Import of ${image} attempt ${attempt}/3 failed — retrying..."
    sleep 3
  done
  [[ "$ok" == true ]] || error "Failed to import ${image} into ${TARGET}'s containerd after 3 attempts."
}
info "Importing app images into ${TARGET}'s k3s containerd..."
import_image mindforge-backend:local
import_image mindforge-labproxy:local
import_image mindforge-frontend:local
[[ "$MINIO_IMPORT" == true ]] && import_image mindforge-minio:local
success "App images imported."

# shellcheck source=lib-lab-images.sh
source "${SCRIPT_DIR}/lib-lab-images.sh"
info "Building + importing lab sandbox images..."
for spec in "${LAB_IMAGE_SPECS[@]}"; do
  IFS='|' read -r _ name _ <<<"$spec"
  target="localhost:5000/${name}"
  id="$(cd "${SCRIPT_DIR}/.." && lab_image_resolve "$name")" || error "Could not build ${name}."
  docker tag "$id" "$target"
  import_image "$target"
done
success "Lab images built and imported."

DEPLOY_DOMAIN="$DOMAIN"; [[ -z "${PUBLIC_HOST:-}" ]] || DEPLOY_DOMAIN=""
info "Backing up remote database (restore point before migrations)..."
ssh_target "cd ~/mindforge && KUBECONFIG=\$HOME/.kube/config bash scripts/backup-db.sh" || error "Remote database backup failed; not migrating without a restore point."
info "Deploying chart..."
ssh_target "cd ~/mindforge && KUBECONFIG=\$HOME/.kube/config IMAGE_TAG=local PUBLIC_HOST='${PUBLIC_HOST:-}' DOMAIN='${DEPLOY_DOMAIN}' bash scripts/deploy-k8s.sh ${DEPLOY_ENV} --set image.registry= --set minio.image=mindforge-minio:local --set piston.image=${PISTON_UPSTREAM}"
success "Chart deployed."

info "Waiting for rollouts..."
for deploy in backend labproxy frontend; do
  ssh_target "KUBECONFIG=\$HOME/.kube/config kubectl rollout status deployment/${deploy} -n mindforge --timeout=180s" \
    || warn "${deploy} rollout did not complete in time — check: kubectl get pods -n mindforge"
done
ssh_target "KUBECONFIG=\$HOME/.kube/config kubectl rollout status statefulset/minio -n mindforge --timeout=180s" || warn "minio rollout did not complete in time"
ssh_target "KUBECONFIG=\$HOME/.kube/config kubectl rollout status deployment/piston -n mindforge-labs --timeout=180s" || warn "piston rollout did not complete in time"

info "Setting up monitoring (Prometheus/Grafana, Loki/Alloy)..."
ssh_target "cd ~/mindforge && KUBECONFIG=\$HOME/.kube/config bash scripts/setup-monitoring.sh" \
  || warn "Monitoring setup failed — the app is deployed; re-run: ssh ${TARGET} 'cd ~/mindforge && bash scripts/setup-monitoring.sh'"

echo ""
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo -e "${GREEN}  MindForge deployed to ${TARGET}${NC}"
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo ""
echo "  App: https://${DOMAIN} (accept the self-signed cert warning)"
echo "  Redeploy after code changes: $0 ${TARGET} ${DOMAIN}"
echo ""
