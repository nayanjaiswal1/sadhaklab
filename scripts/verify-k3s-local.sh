#!/usr/bin/env bash
set -euo pipefail

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info()    { echo -e "${BLUE}[INFO]${NC}  $*"; }
success() { echo -e "${GREEN}[OK]${NC}    $*"; }
warn()    { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error()   { echo -e "${RED}[ERROR]${NC} $*" >&2; exit 1; }

SYSBOX_READY=false
command -v sysbox-runc &>/dev/null && SYSBOX_READY=true
LABS_IMAGE_REGISTRY="${REGISTRY:-localhost:5000}"

info "── Verifying the deploy actually works ──"

for deploy in backend labproxy frontend; do
  kubectl rollout status "deployment/${deploy}" -n mindforge --timeout=10s \
    || error "deployment/${deploy} is not Available — check: kubectl get pods -n mindforge; kubectl describe deployment/${deploy} -n mindforge"
done
success "backend/labproxy/frontend deployments are Available."

info "Checking backend /health via port-forward..."
pf_log="$(mktemp)"
kubectl port-forward -n mindforge svc/backend :8080 &>"$pf_log" &
PF_PID=$!
trap 'kill $PF_PID 2>/dev/null || true; rm -f "$pf_log"' EXIT
health_ok=false
for i in $(seq 1 15); do
  pf_port="$(sed -n 's/.*127\.0\.0\.1:\([0-9]*\) ->.*/\1/p' "$pf_log" | head -1)"
  if [[ -n "$pf_port" ]] && curl -sf "http://127.0.0.1:${pf_port}/health" &>/dev/null; then health_ok=true; break; fi
  sleep 1
done
kill "$PF_PID" 2>/dev/null || true
rm -f "$pf_log"
trap - EXIT
[[ "$health_ok" == true ]] || error "Backend /health did not respond — check: kubectl logs -n mindforge -l app=backend"
success "Backend /health responded."

gw_ok="$(kubectl get gateway mindforge -n mindforge -o jsonpath='{.status.conditions[?(@.type=="Programmed")].status}' 2>/dev/null || true)"
[[ "$gw_ok" == "True" ]] || warn "Gateway 'mindforge' is not Programmed yet — check: kubectl describe gateway mindforge -n mindforge (Traefik can take a few seconds after a fresh apply)."
route_ok="$(kubectl get httproute mindforge -n mindforge -o jsonpath='{.status.parents[0].conditions[?(@.type=="Accepted")].status}' 2>/dev/null || true)"
[[ "$route_ok" == "True" ]] || warn "HTTPRoute 'mindforge' is not Accepted yet — check: kubectl describe httproute mindforge -n mindforge"
[[ "$gw_ok" == "True" && "$route_ok" == "True" ]] && success "Gateway + HTTPRoute programmed."

api_ips="$(kubectl get endpointslice kubernetes -o jsonpath='{.endpoints[*].addresses[*]}' 2>/dev/null || true)"
node_ips="$(kubectl get nodes -o jsonpath='{.items[*].status.addresses[?(@.type=="InternalIP")].address}' 2>/dev/null || true)"
for ip in $api_ips; do
  [[ " $node_ips " == *" $ip "* ]] || error "The Kubernetes API advertises ${ip}, which is not a node address (stale lease): in-cluster API calls will time out intermittently. Fix: docs/dev/local-k3s-dev.md, 'Stale API server address'."
done
success "The Kubernetes API advertises only node addresses."

if [[ "$SYSBOX_READY" == true ]]; then
  SYSBOX_IMAGE="${LABS_IMAGE_REGISTRY}/mindforge/lab-docker-sysbox:27"
  delete_test_pod() {
    timeout 60 kubectl delete pod sysbox-e2e-test -n mindforge-labs --ignore-not-found --now &>/dev/null && return 0
    warn "sysbox-e2e-test did not terminate; force-deleting. Its container may still be running: sudo crictl ps -a --name sandbox"
    timeout 30 kubectl delete pod sysbox-e2e-test -n mindforge-labs --ignore-not-found --force --grace-period=0 &>/dev/null       || error "could not delete pod sysbox-e2e-test in mindforge-labs"
  }
  info "End-to-end nested-docker smoke test (${SYSBOX_IMAGE}, pulled via registry — the real path a student's session takes)..."
  delete_test_pod
  cat <<EOF | kubectl apply -f - >/dev/null
apiVersion: v1
kind: Pod
metadata:
  name: sysbox-e2e-test
  namespace: mindforge-labs
spec:
  runtimeClassName: sysbox-runc
  hostUsers: false
  restartPolicy: Never
  containers:
  - name: sandbox
    image: ${SYSBOX_IMAGE}
    resources:
      requests: {cpu: 250m, memory: 512Mi, ephemeral-storage: 10Gi}
      limits: {cpu: "2.0", memory: 1536Mi, ephemeral-storage: 10Gi}
    securityContext:
      capabilities: {drop: ["ALL"]}
      allowPrivilegeEscalation: false
      seccompProfile: {type: RuntimeDefault}
    volumeMounts:
    - {name: docker-lib, mountPath: /var/lib/docker}
  volumes:
  - name: docker-lib
    emptyDir: {sizeLimit: 10Gi}
EOF
  scheduled=false
  for i in $(seq 1 30); do
    phase="$(kubectl get pod sysbox-e2e-test -n mindforge-labs -o jsonpath='{.status.phase}' 2>/dev/null || true)"
    [[ "$phase" == "Running" ]] && { scheduled=true; break; }
    [[ "$phase" == "Failed" ]] && break
    sleep 2
  done
  if [[ "$scheduled" != true ]]; then
    kubectl describe pod sysbox-e2e-test -n mindforge-labs || true
    delete_test_pod
    error "Nested-docker test Pod never reached Running — see events above (common cause: no node labeled mindforge.io/sysbox=true)."
  fi
  docker_ready=false
  for i in $(seq 1 70); do
    timeout 10 kubectl exec sysbox-e2e-test -n mindforge-labs -- docker info &>/dev/null && { docker_ready=true; break; }
    sleep 1
  done
  delete_test_pod
  [[ "$docker_ready" == true ]] || error "Nested dockerd never came up inside the sysbox Pod — the docker course would still fail for students."
  success "Nested-docker lab verified end-to-end — the docker course actually works."
else
  warn "Skipped nested-docker verification (sysbox not installed) — the docker course is NOT usable on this deploy yet."
fi
