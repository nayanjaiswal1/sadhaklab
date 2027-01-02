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

if ! groups | grep -q '\bdocker\b'; then
  info "Adding $USER to the docker group (needs sudo password)..."
  sudo usermod -aG docker "$USER"
  warn "Group membership only takes effect in a NEW shell — re-run this script in a fresh terminal if the next docker command fails with a permission error."
fi

TRAEFIK_CFG=/var/lib/rancher/k3s/server/manifests/k3s-traefik-config.yaml
ensure_traefik_cfg() {
  sudo mkdir -p "$(dirname "$TRAEFIK_CFG")"
  sudo cmp -s k8s/local-cluster-setup/traefik-gateway-helmchartconfig.yaml "$TRAEFIK_CFG" \
    || sudo cp k8s/local-cluster-setup/traefik-gateway-helmchartconfig.yaml "$TRAEFIK_CFG"
}
ensure_traefik_cfg
if ! command -v k3s &>/dev/null; then
  info "Installing k3s..."
  curl -sfL https://get.k3s.io -o /tmp/k3s-install.sh
  sudo INSTALL_K3S_EXEC="--write-kubeconfig-mode 644" sh /tmp/k3s-install.sh
  success "k3s installed."
fi

mkdir -p ~/.kube
sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config
sudo chown "$USER" ~/.kube/config
chmod 600 ~/.kube/config
export KUBECONFIG=~/.kube/config
if ! grep -q 'KUBECONFIG=~/.kube/config' ~/.bashrc 2>/dev/null; then
  echo 'export KUBECONFIG=~/.kube/config' >> ~/.bashrc
fi

info "Waiting for the node to be Ready..."
for i in $(seq 1 30); do
  [[ "$(kubectl get nodes --no-headers 2>/dev/null)" == *" Ready "* ]] && break
  sleep 2
done
[[ "$(kubectl get nodes --no-headers 2>/dev/null)" == *" Ready "* ]] || error "Node never became Ready — check: sudo systemctl status k3s"
success "k3s node Ready."

info "Waiting for Traefik (Gateway API provider) to come up..."
for i in $(seq 1 60); do
  kubectl get gatewayclass traefik &>/dev/null && break
  sleep 3
done
kubectl get gatewayclass traefik &>/dev/null || error "GatewayClass 'traefik' never appeared — check: kubectl get pods -n kube-system"
success "Traefik GatewayClass registered."

REGISTRIES_YAML=/etc/rancher/k3s/registries.yaml
if ! sudo test -f "$REGISTRIES_YAML" || ! sudo grep -q 'localhost:5000' "$REGISTRIES_YAML" 2>/dev/null; then
  info "Configuring k3s's containerd to trust localhost:5000 as plain HTTP..."
  sudo mkdir -p /etc/rancher/k3s
  cat <<'EOF' | sudo tee "$REGISTRIES_YAML" >/dev/null
mirrors:
  "localhost:5000":
    endpoint:
      - "http://localhost:5000"
configs:
  "localhost:5000":
    tls:
      insecure_skip_verify: true
EOF
  info "Restarting k3s to pick up registries.yaml..."
  sudo systemctl restart k3s
  info "Waiting for the node to be Ready again..."
  for i in $(seq 1 30); do
    [[ "$(kubectl get nodes --no-headers 2>/dev/null)" == *" Ready "* ]] && break
    sleep 2
  done
  [[ "$(kubectl get nodes --no-headers 2>/dev/null)" == *" Ready "* ]] || error "Node never became Ready after restart — check: sudo systemctl status k3s"
  success "k3s trusts localhost:5000."
else
  info "k3s already trusts localhost:5000 — skipping."
fi

if [[ -d /run/systemd/system ]]; then
  UNIT_PATH=/etc/systemd/system/mindforge-local-registry.service
  if ! sudo diff -q k8s/local-cluster-setup/mindforge-local-registry.service "$UNIT_PATH" &>/dev/null; then
    info "Installing mindforge-local-registry systemd unit..."
    sudo cp k8s/local-cluster-setup/mindforge-local-registry.service "$UNIT_PATH"
    sudo systemctl daemon-reload
  fi
  sudo systemctl enable --now mindforge-local-registry >/dev/null
  success "Local registry running as a systemd unit (self-heals on removal/reboot)."
else
  warn "No systemd in this environment — falling back to push-lab-images.sh's ad hoc 'docker run --restart=always', which won't survive an outright container removal."
fi

if ! command -v helm &>/dev/null; then
  info "Installing Helm..."
  curl -fsSL https://raw.githubusercontent.com/helm/helm/v3.16.4/scripts/get-helm-3 -o /tmp/get_helm.sh
  chmod +x /tmp/get_helm.sh
  sudo env DESIRED_VERSION=v3.16.4 /tmp/get_helm.sh
  success "Helm installed."
fi

if ! kubectl get deploy cert-manager -n cert-manager &>/dev/null; then
  info "Installing cert-manager (with Gateway API support)..."
  helm repo add jetstack https://charts.jetstack.io >/dev/null 2>&1 || true
  helm repo update jetstack >/dev/null
  helm install cert-manager jetstack/cert-manager \
    --namespace cert-manager --create-namespace \
    --set crds.enabled=true \
    --set config.apiVersion=controller.config.cert-manager.io/v1alpha1 \
    --set config.kind=ControllerConfiguration \
    --set config.enableGatewayAPI=true
  info "Waiting for cert-manager to be ready..."
  kubectl wait --for=condition=Available deployment/cert-manager -n cert-manager --timeout=120s
  kubectl wait --for=condition=Available deployment/cert-manager-webhook -n cert-manager --timeout=120s
  success "cert-manager installed."
else
  info "cert-manager already installed."
fi

kubectl apply -f k8s/local-cluster-setup/selfsigned-issuer.yaml
success "Local ClusterIssuer ready."

echo ""
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo -e "${GREEN}  k3s cluster ready for MindForge${NC}"
echo -e "${GREEN}══════════════════════════════════════════════${NC}"
echo ""
echo "  Next:  bash scripts/build-k3s-local-images.sh"
echo "         bash scripts/deploy-k8s.sh dev"
echo ""
