#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
LAB_IMAGE_NAME="mindforge/lab-debug:1"
STAMP_PATH="/opt/mindforge/RUNTIME_ID"
NAMESPACE="${NAMESPACE:-mindforge}"

die() { echo "import-lab-artifacts: $*" >&2; exit 1; }
usage() { die "usage: $0 --target k8s|local [--partial] [--from-cache CACHE] LABSET_DIR"; }

target="" partial="" dir="" from_cache="" merge_cache="" assemble_only="" ssh_host=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --target) target="${2:-}"; shift 2 ;;
    --partial) partial="--partial"; shift ;;
    --assemble-only) assemble_only=1; shift ;;
    --ssh) ssh_host="${2:-}"; shift 2 ;;
    --from-cache) from_cache="${2:-}"; shift 2 ;;
    --merge-cache) merge_cache="${2:-}"; shift 2 ;;
    -*) usage ;;
    *) [[ -z "$dir" ]] || usage; dir="$1"; shift ;;
  esac
done
[[ "$target" == "k8s" || "$target" == "local" ]] || usage
[[ -n "$dir" ]] || usage
[[ -z "$ssh_host" || "$target" == "k8s" ]] || die "--ssh only applies to --target k8s"

kc() {
  if [[ -n "$ssh_host" ]]; then
    ssh -o BatchMode=yes -o ConnectTimeout=10 "$ssh_host" "KUBECONFIG=\$HOME/.kube/config kubectl $*"
  else
    kubectl "$@"
  fi
}
[[ -z "$assemble_only" || -n "$from_cache" ]] || die "--assemble-only needs --from-cache"
[[ -z "$merge_cache" || -n "$from_cache" ]] || die "--merge-cache needs --from-cache"
if [[ -n "$merge_cache" ]]; then
  mkdir -p "$from_cache"
  if [[ -d "$merge_cache" ]]; then cp -a "$merge_cache/." "$from_cache/"; fi
fi
[[ -z "$from_cache" || -d "$from_cache" ]] || die "--from-cache $from_cache is not a directory"
command -v docker >/dev/null || die "docker is required to read the lab image's runtime stamp"

if [[ -z "${LAB_IMAGE:-}" ]]; then
  if [[ -n "$ssh_host" ]]; then
    registry="localhost:5000"
  elif [[ "$target" == "k8s" ]]; then
    registry="$(kubectl get configmap mindforge-config -n "$NAMESPACE" -o jsonpath='{.data.LABS_IMAGE_REGISTRY}')"
  else
    registry="$(grep -m1 '^LABS_IMAGE_REGISTRY=' "$PROJECT_ROOT/backend/.env" | cut -d= -f2- || true)"
  fi
  LAB_IMAGE="${registry:+${registry}/}${LAB_IMAGE_NAME}"
fi

runtime_id="$(docker run --rm --pull missing --entrypoint cat "$LAB_IMAGE" "$STAMP_PATH" | tr -d '[:space:]')"
[[ -n "$runtime_id" ]] || die "$LAB_IMAGE carries no runtime stamp at $STAMP_PATH"

if [[ -n "$from_cache" ]]; then
  mkdir -p "$dir"
  dir="$(cd "$dir" && pwd)"
  from_cache="$(cd "$from_cache" && pwd)"
  checker="$(bash "$PROJECT_ROOT/scripts/checker-id.sh")"
  prune=(--prune)
  [[ -z "$assemble_only" ]] || prune=()
  (cd "$PROJECT_ROOT/backend" && go run ./cmd/coursegen blocks verify --artifact "$dir" --cache "$from_cache" \
     --cached-only "${prune[@]}" --runtime-id "$runtime_id" --checker-id "$checker")
fi
[[ -f "$dir/manifest.json" ]] || die "$dir is not a labset (no manifest.json)"
dir="$(cd "$dir" && pwd)"
if [[ -n "$assemble_only" ]]; then
  echo "import-lab-artifacts: $dir complete for lab runtime ${runtime_id:0:12} (assemble-only, nothing imported)"
  exit 0
fi
echo "import-lab-artifacts: $dir -> $target (lab runtime ${runtime_id:0:12} from $LAB_IMAGE)"

if [[ "$target" == "k8s" ]]; then
  tar -C "$dir" -cf - . |
    kc exec -i -n "$NAMESPACE" deploy/backend -- /app/coursegen blocks import --expect-runtime-id "$runtime_id" $partial -
  if [[ -z "$partial" ]]; then
    tar -C "$dir" -cf - . | kc exec -i -n "$NAMESPACE" deploy/backend -- /app/coursegen blocks publish-labset -
  fi
else
  cd "$PROJECT_ROOT/backend"
  go run ./cmd/coursegen blocks import --expect-runtime-id "$runtime_id" $partial "$dir"
fi
