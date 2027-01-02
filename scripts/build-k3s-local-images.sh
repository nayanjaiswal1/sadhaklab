#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "$PROJECT_ROOT"
source scripts/kit-env.sh

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[INFO]${NC}  $*"; }
success() { echo -e "${GREEN}[OK]${NC}    $*"; }
error()   { echo -e "${RED}[ERROR]${NC} $*" >&2; exit 1; }

command -v docker &>/dev/null || error "docker is not installed."
[[ -n "${IMAGE_REGISTRY:-}" || "${BUILD_ONLY:-}" == 1 ]] || command -v k3s &>/dev/null || error "k3s is not installed — run scripts/setup-k3s-local.sh first."

DOMAIN="${DOMAIN:-mindforge.127.0.0.1.nip.io}"

TARGET="${1:-all}"
case "$TARGET" in backend|frontend|all) ;; *) error "usage: $0 [backend|frontend|all]" ;; esac
IMAGES=()

LABELS=(--label "org.opencontainers.image.source=https://github.com/nayanjaiswal1/sadhaklab" --label "org.opencontainers.image.version=${APP_VERSION:-dev}" --label "org.opencontainers.image.revision=${GIT_COMMIT:-unknown}")

BUILD_CGROUP=()
if [[ -d /run/systemd/system ]] && sudo -n systemctl set-property --runtime mindforgebuild.slice CPUWeight=idle 2>/dev/null \
  && sudo -n systemctl start mindforgebuild.slice \
  && [[ "$(docker info -f '{{.CgroupDriver}}' 2>/dev/null)" == systemd ]]; then
  BUILD_CGROUP=(--cgroup-parent mindforgebuild.slice)
fi

build() {
  local image="$1" dir="$2" key
  shift 2
  key="$(git rev-parse "HEAD:$dir" "HEAD:scripts/build-k3s-local-images.sh" | tr '\n' ' ')${DOMAIN} ${GOOGLE_OAUTH_ENABLED:-false}"
  if [[ "${REUSE_IMAGES:-}" == 1 && "$(docker image inspect -f '{{index .Config.Labels "mindforge.inputs"}}' "$image:local" 2>/dev/null)" == "$key" ]]; then
    info "Reusing $image:local (inputs unchanged)"
    return
  fi
  docker build ${BUILD_CGROUP[@]+"${BUILD_CGROUP[@]}"} "${LABELS[@]}" --label "mindforge.inputs=$key" "${KIT_DOCKER_SECRET[@]}" -t "$image:local" "$@" "$dir/"
}

if [[ "$TARGET" != frontend ]]; then
  IMAGES+=(mindforge-backend mindforge-labproxy)
  info "Building backend..."
  build mindforge-backend backend -f backend/Dockerfile

  info "Building labproxy..."
  build mindforge-labproxy backend -f backend/Dockerfile.labproxy
fi

if [[ "$TARGET" != backend ]]; then
  IMAGES+=(mindforge-frontend)

  info "Building frontend (NEXT_PUBLIC_* baked in for https://${DOMAIN})..."
  build mindforge-frontend frontend -f frontend/Dockerfile \
    --build-arg NEXT_PUBLIC_APP_VERSION="${APP_VERSION:-}" \
    --build-arg NEXT_PUBLIC_API_URL="" \
    --build-arg NEXT_PUBLIC_APP_URL="https://${DOMAIN}" \
    --build-arg NEXT_PUBLIC_MEDIA_URL="https://${DOMAIN}" \
    --build-arg NEXT_PUBLIC_LAB_PROXY_URL="wss://${DOMAIN}/lab-ws" \
    --build-arg NEXT_PUBLIC_LAB_IDE_PATH_MODE="1" \
    --build-arg NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED="${GOOGLE_OAUTH_ENABLED:-false}" \
    --build-arg NEXT_PUBLIC_GITHUB_OAUTH_ENABLED="false" \
    --build-arg NEXT_PUBLIC_LINKEDIN_OAUTH_ENABLED="false"
fi

if [[ "${BUILD_ONLY:-}" == 1 ]]; then
  success "Images built: ${IMAGES[*]/%/:local}"
  exit 0
elif [[ -n "${IMAGE_REGISTRY:-}" ]]; then
  info "Pushing images to ${IMAGE_REGISTRY}..."
  for img in "${IMAGES[@]}"; do
    ref="${IMAGE_REGISTRY}/${img}:${IMAGE_TAG:-local}"
    docker tag "${img}:local" "$ref"
    for attempt in 1 2 3; do docker push "$ref" && break; [[ $attempt == 3 ]] && error "push of ${img} failed after 3 attempts"; done
  done
else
  info "Importing images into k3s's containerd..."
  for img in "${IMAGES[@]}"; do
    docker tag "${img}:local" "${img}:${IMAGE_TAG:-local}"
    docker save "${img}:${IMAGE_TAG:-local}" | sudo k3s ctr images import -
  done
fi
success "Images built and imported: ${IMAGES[*]/%/:local}"
echo ""
echo "  Next: bash scripts/deploy-k8s.sh dev"
echo ""
