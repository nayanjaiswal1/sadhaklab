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

command -v docker &>/dev/null || error "docker is not installed."

REGISTRY="${REGISTRY:-localhost:5000}"
USING_LOCAL_DEFAULT=false
case "$REGISTRY" in localhost:5000 | 127.0.0.1:5000 | 0.0.0.0:5000) USING_LOCAL_DEFAULT=true ;; esac

case "${1:-}" in
  "") mode="" ;;
  --bootstrap) mode=bootstrap ;;
  --unverified) mode=unverified ;;
  *) error "unknown argument '$1' (--bootstrap or --unverified)" ;;
esac
if [[ -n "${VERIFIED_IMAGES_FILE:-}" ]]; then
  [[ -z "$mode" ]] || error "--$mode does not combine with VERIFIED_IMAGES_FILE"
  mode=verified
elif [[ -z "$mode" ]]; then
  [[ "$USING_LOCAL_DEFAULT" == false ]] ||
    error "refusing to overwrite the lab images on ${REGISTRY} (what students run) without a verified-images record: use --bootstrap on a fresh host (pushes only missing tags) or --unverified on a dev box."
  mode=unverified
fi

if [[ "$USING_LOCAL_DEFAULT" == true ]]; then
  if docker ps --format '{{.Names}}' | grep -qx mindforge-local-registry; then
    info "Local registry container already running."
  elif systemctl is-enabled mindforge-local-registry &>/dev/null; then
    info "Starting mindforge-local-registry via systemd..."
    sudo systemctl start mindforge-local-registry
  elif docker ps -a --format '{{.Names}}' | grep -qx mindforge-local-registry; then
    info "Starting existing local registry container..."
    docker start mindforge-local-registry >/dev/null
  else
    warn "No systemd unit found (see scripts/setup-k3s-local.sh) — starting a plain docker container instead. It won't survive a 'docker rm'; re-run scripts/setup-k3s-local.sh to install the self-healing systemd unit."
    docker run -d --restart=always -p 127.0.0.1:5000:5000 -v mindforge-registry-data:/var/lib/registry --name mindforge-local-registry registry:2 >/dev/null
  fi
  success "Local registry ready at ${REGISTRY}."

  if command -v k3s &>/dev/null && [[ ! -f /etc/rancher/k3s/registries.yaml ]]; then
    warn "k3s has no /etc/rancher/k3s/registries.yaml — pulls from ${REGISTRY} will fail with an HTTPS error until scripts/setup-k3s-local.sh has been (re-)run."
  fi
fi

# shellcheck source=lib-lab-images.sh
source "${SCRIPT_DIR}/lib-lab-images.sh"

declare -A verified=()
if [[ "$mode" == verified ]]; then
  lab_record_current "$VERIFIED_IMAGES_FILE" ||
    error "$VERIFIED_IMAGES_FILE is missing or was recorded for another lab-images/ or content/bundles tree: run scripts/ci-bundle-verify.sh so it records the images again."
  while read -r name id; do
    [[ -z "$name" || "$name" == \#* ]] || verified["$name"]="$id"
  done <"$VERIFIED_IMAGES_FILE"
fi

pushed=0

push_id() {
  if docker image inspect "$1" &>/dev/null; then
    docker tag "$1" "$2"
    if [[ "$3" != "$1" ]]; then
      info "Pushing ${2} (${1})..."
      docker push "$2"
      pushed=$((pushed + 1))
    fi
  elif [[ "$3" == "$1" ]]; then
    docker pull -q "$2" >/dev/null
  else
    error "$2 serves ${3:-nothing}, but the labs were verified on $1, which is not in local docker: run scripts/ci-bundle-verify.sh again."
  fi
  local got
  got="$(lab_image_served_id "$2")" || error "cannot confirm what $2 serves."
  [[ "$got" == "$1" ]] || error "$2 serves ${got:-nothing} after the push, expected $1."
}

for spec in "${LAB_IMAGE_SPECS[@]}"; do
  IFS='|' read -r dockerfile name context <<<"$spec"
  target="${REGISTRY}/${name}"
  if [[ "$mode" == unverified ]]; then
    info "Building ${name} (${dockerfile})..."
    docker build -t "$target" -f "$dockerfile" "$context"
    info "Pushing ${target}..."
    docker push "$target"
    pushed=$((pushed + 1))
  else
    now="$(lab_image_served_id "$target")" || error "stopping: the registry state of ${target} is unknown."
    if [[ "$mode" == bootstrap && -n "$now" ]]; then
      info "${target} is already served; --bootstrap never overwrites it."
      continue
    fi
    inputs="$(lab_image_inputs "$name")" || error "cannot read the inputs of ${name}."
    id="${verified[$name]:-}"
    if [[ -z "$id" ]]; then
      if [[ "$mode" == verified && -n "$now" ]]; then
        state="$(lab_image_state served "$name")"
        if [[ ! -f "$state" ]]; then
          warn "${target}: served before its inputs were tracked; keeping it."
          lab_image_remember served "$name" "$inputs" "$now"
          continue
        fi
        if [[ "$(<"$state")" == "$inputs $now" ]]; then
          info "${target}: inputs unchanged; keeping it."
          continue
        fi
      fi
      id="$(lab_image_resolve "$name")" || error "could not build ${name}."
    fi
    push_id "$id" "$target" "$now"
    lab_image_remember served "$name" "$inputs" "$id"
  fi
  success "${target} done."
done

PREPULL_NS="${LABS_K8S_NAMESPACE:-mindforge-labs}"
if ((pushed > 0)) && command -v kubectl &>/dev/null &&
  kubectl -n "$PREPULL_NS" get daemonset lab-image-prepull &>/dev/null; then
  if kubectl -n "$PREPULL_NS" rollout restart daemonset/lab-image-prepull >/dev/null; then
    info "Restarted ${PREPULL_NS}/lab-image-prepull so nodes pull the new lab images."
  else
    warn "could not restart ${PREPULL_NS}/lab-image-prepull; nodes keep the old lab images until it restarts."
  fi
fi

echo ""
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo -e "${GREEN}  Lab images pushed to ${REGISTRY}${NC}"
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo ""
echo "  Set LABS_IMAGE_REGISTRY=${REGISTRY} wherever the backend runs, then"
echo "  restart it (native hybrid dev: backend/.env + restart air; in-cluster:"
echo "  kubectl rollout restart deployment/backend -n mindforge)."
echo ""
