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

command -v sysbox-runc &>/dev/null || error "sysbox-runc not found on PATH — install sysbox-ce first (see nestybox/sysbox releases)."
pgrep -x sysbox-mgr &>/dev/null || error "sysbox-mgr isn't running — check: sudo systemctl status sysbox"
pgrep -x sysbox-fs &>/dev/null || error "sysbox-fs isn't running — check: sudo systemctl status sysbox"
success "sysbox-ce is installed and its daemons are running."

TMPL=/var/lib/rancher/k3s/agent/etc/containerd/config.toml.tmpl
if sudo test -f "$TMPL" && sudo grep -q 'runtimes.sysbox-runc' "$TMPL"; then
  info "containerd already has a sysbox-runc runtime entry — skipping."
else
  info "Writing $TMPL (needs sudo)..."
  sudo mkdir -p "$(dirname "$TMPL")"
  if sudo test -f "$TMPL"; then
    warn "$TMPL already exists and doesn't mention sysbox-runc — appending rather than overwriting. Verify it still starts with {{ template \"base\" . }}."
    sudo tee -a "$TMPL" >/dev/null <<'EOF'

[plugins.'io.containerd.cri.v1.runtime'.containerd.runtimes.sysbox-runc]
  runtime_type = "io.containerd.runc.v2"
[plugins.'io.containerd.cri.v1.runtime'.containerd.runtimes.sysbox-runc.options]
  SystemdCgroup = false
  BinaryName = "/usr/bin/sysbox-runc"
EOF
  else
    sudo tee "$TMPL" >/dev/null <<'EOF'
{{ template "base" . }}

[plugins.'io.containerd.cri.v1.runtime'.containerd.runtimes.sysbox-runc]
  runtime_type = "io.containerd.runc.v2"
[plugins.'io.containerd.cri.v1.runtime'.containerd.runtimes.sysbox-runc.options]
  SystemdCgroup = false
  BinaryName = "/usr/bin/sysbox-runc"
EOF
  fi
  success "containerd runtime entry written."

  info "Restarting k3s to apply it (brief control-plane blip; port-forwards will drop and need restarting)..."
  sudo systemctl restart k3s
  info "Waiting for the node to be Ready again..."
  for i in $(seq 1 30); do
    [[ "$(kubectl get nodes --no-headers 2>/dev/null)" == *" Ready "* ]] && break
    sleep 2
  done
  [[ "$(kubectl get nodes --no-headers 2>/dev/null)" == *" Ready "* ]] || error "Node never came back Ready after restart — check: sudo systemctl status k3s; sudo journalctl -u k3s -n 100"
  success "k3s node Ready."
fi

NODE="$(kubectl get nodes -o jsonpath='{.items[0].metadata.name}')"
kubectl label node "$NODE" mindforge.io/sysbox=true --overwrite
success "Node $NODE labeled mindforge.io/sysbox=true."

CHART=k8s/chart/mindforge
adopt_chart_object() {
  local tmpl="$1"; shift
  helm template mindforge "$CHART" -n mindforge --set piston.enabled=false --set domain=unused.invalid --show-only "templates/${tmpl}" | kubectl apply -f - >/dev/null
  for obj in "$@"; do
    kubectl label "$obj" app.kubernetes.io/managed-by=Helm --overwrite >/dev/null
    kubectl annotate "$obj" meta.helm.sh/release-name=mindforge meta.helm.sh/release-namespace=mindforge --overwrite >/dev/null
  done
}
kubectl get runtimeclass sysbox-runc >/dev/null 2>&1 || adopt_chart_object runtimeclass-sysbox.yaml runtimeclass/sysbox-runc
success "RuntimeClass sysbox-runc registered."

kubectl get namespace mindforge-labs >/dev/null 2>&1 || adopt_chart_object namespaces.yaml namespace/mindforge-labs

info "Smoke-testing with a throwaway Pod in mindforge-labs..."
kubectl delete pod sysbox-smoketest -n mindforge-labs --ignore-not-found --now &>/dev/null
cat <<'EOF' | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: sysbox-smoketest
  namespace: mindforge-labs
spec:
  runtimeClassName: sysbox-runc
  hostUsers: false
  restartPolicy: Never
  containers:
  - name: test
    image: busybox:1.36
    command: ["sh", "-c", "echo sysbox-ok && sleep 30"]
EOF

ok=false
for i in $(seq 1 30); do
  phase="$(kubectl get pod sysbox-smoketest -n mindforge-labs -o jsonpath='{.status.phase}' 2>/dev/null || true)"
  if [[ "$phase" == "Running" || "$phase" == "Succeeded" ]]; then ok=true; break; fi
  if [[ "$phase" == "Failed" ]]; then break; fi
  sleep 2
done

if [[ "$ok" == true ]]; then
  success "Smoke test Pod reached $phase — sysbox-runc works in this cluster."
  [[ "$(kubectl logs sysbox-smoketest -n mindforge-labs 2>&1)" == *sysbox-ok* ]] && success "Container output confirmed."
else
  kubectl describe pod sysbox-smoketest -n mindforge-labs || true
  kubectl delete pod sysbox-smoketest -n mindforge-labs --ignore-not-found --now &>/dev/null
  error "Smoke test Pod never reached Running/Succeeded — see events above. Common cause: sysbox-ce version predates the containerd-integration fix (see https://docs.k3s.io/blog/2025/09/27/k3s-sysbox); may need building sysbox-runc from source."
fi
kubectl delete pod sysbox-smoketest -n mindforge-labs --ignore-not-found --now &>/dev/null

echo ""
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo -e "${GREEN}  sysbox-runc ready as a k3s RuntimeClass${NC}"
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo ""
echo "  Set in backend/.env:  LABS_NESTED_DOCKER_RUNTIME_CLASS=sysbox-runc"
echo "  Then restart the backend (air doesn't reload on .env changes)."
echo ""
echo "  Next: bash scripts/push-lab-images.sh --bootstrap (dev box rebuild: --unverified), then set LABS_IMAGE_REGISTRY"
echo "  (see its output) alongside LABS_NESTED_DOCKER_RUNTIME_CLASS above."
echo ""
