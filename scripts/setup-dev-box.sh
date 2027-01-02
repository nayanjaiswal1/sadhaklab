#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

BACKEND_PORT="${BACKEND_PORT:-8090}"
FRONTEND_PORT=3000

have() { command -v "$1" >/dev/null 2>&1; }
need_file() { [[ -f "$1" ]] || { echo "missing $1 — copy it from your main machine first" >&2; exit 1; }; }

set_env() {
  local file="$1" key="$2" val="$3" keep="${4:-}"
  touch "$file"; chmod 600 "$file"
  if grep -q "^${key}=" "$file"; then
    [[ -n "$keep" ]] && return 0
    sed -i "s|^${key}=.*|${key}=${val}|" "$file"
  else
    printf '%s=%s\n' "$key" "$val" >> "$file"
  fi
}

need_file .env
need_file backend/.env
chmod 600 .env backend/.env

export PATH="$HOME/.local/node/bin:$PATH"
sudo apt-get update -y
sudo apt-get install -y make git curl unzip golang-go postgresql-client openssl
have bun       || curl -fsSL https://bun.sh/install | bash
have node      || { v=$(curl -fsSL https://nodejs.org/dist/index.json | grep -o "\"version\":\"v26[^\"]*\"" | head -1 | cut -d\" -f4) \
                    && mkdir -p ~/.local/node && curl -fsSL "https://nodejs.org/dist/$v/node-$v-linux-x64.tar.xz" | tar -xJ --strip-components=1 -C ~/.local/node; }
have kubectl   || { curl -fsSLo /tmp/kubectl "https://dl.k8s.io/release/$(curl -fsSL https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl" \
                    && sudo install /tmp/kubectl /usr/local/bin/kubectl; }
have tailscale || curl -fsSL https://tailscale.com/install.sh | sh

grep -q ".bun/bin" ~/.bashrc || echo 'export PATH="$HOME/.bun/bin:$PATH"' >> ~/.bashrc
grep -q ".local/node/bin" ~/.bashrc || echo 'export PATH="$HOME/.local/node/bin:$PATH"' >> ~/.bashrc
export PATH="$HOME/.bun/bin:$PATH"

if [[ ! -s "$HOME/.kube/config" ]]; then
  mkdir -p ~/.kube
  sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config
  sudo chown "$USER" ~/.kube/config
fi
chmod 600 ~/.kube/config
export KUBECONFIG="$HOME/.kube/config"
grep -q KUBECONFIG ~/.bashrc || echo 'export KUBECONFIG="$HOME/.kube/config"' >> ~/.bashrc
kubectl get pods -n mindforge >/dev/null || { echo "kubectl cannot reach the mindforge namespace" >&2; exit 1; }

bash "$(dirname "${BASH_SOURCE[0]}")/tailscale-serve.sh"
ts_host="$(tailscale status --json | python3 -c 'import sys,json;print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))')"

set_env backend/.env PORT "$BACKEND_PORT"
set_env backend/.env KUBECONFIG "$HOME/.kube/config"
set_env backend/.env PISTON_URL "http://localhost:2000"
set_env backend/.env LABS_RUNTIME "kubernetes"
if ! grep -q '^LAB_TOKEN_SECRET=.\+' backend/.env; then
  secret="$(kubectl get secret -n mindforge -o name | grep -m1 'secret/mindforge-secrets')"
  set_env backend/.env LAB_TOKEN_SECRET "$(kubectl get "$secret" -n mindforge -o jsonpath='{.data.LAB_TOKEN_SECRET}' | base64 -d)"
fi

set_env frontend/.env.local BACKEND_URL "http://127.0.0.1:${BACKEND_PORT}"
set_env frontend/.env.local NEXT_ALLOWED_DEV_ORIGINS "$ts_host"
set_env frontend/.env.local NEXT_PUBLIC_LAB_PROXY_URL "wss://${ts_host}:8443/lab-ws"

DEV_DB=mindforge_dev
PG_LOCAL_PORT=15432
if ! grep -q "^DATABASE_URL=.*@127.0.0.1:${PG_LOCAL_PORT}/${DEV_DB}" backend/.env; then
  cp backend/.env "backend/.env.bak.$(date +%s)"
  pw="$(openssl rand -hex 16)"
  kubectl exec -i -n mindforge postgres-0 -- sh -c 'psql -U "$POSTGRES_USER" -d postgres -v ON_ERROR_STOP=1 -q' <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${DEV_DB}') THEN
    CREATE ROLE ${DEV_DB} LOGIN PASSWORD '${pw}';
  ELSE
    ALTER ROLE ${DEV_DB} PASSWORD '${pw}';
  END IF;
END \$\$;
SELECT 'CREATE DATABASE ${DEV_DB} OWNER ${DEV_DB}' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${DEV_DB}')\gexec
SQL
  set_env backend/.env DATABASE_URL "postgres://${DEV_DB}:${pw}@127.0.0.1:${PG_LOCAL_PORT}/${DEV_DB}?sslmode=disable"
fi
sed -i '/^DEV_SEED_REMOTE_DB=/d' backend/.env

read -r -p "Verify and import the platform debug labs now (slow first run, needs Docker)? [y/N] " ans
if [[ "$ans" =~ ^[Yy]$ ]]; then
  docker network inspect mindforge-labs >/dev/null 2>&1 || docker network create mindforge-labs >/dev/null
  docker build -t mindforge/lab-debug:1 -f lab-images/lab-debug/Dockerfile lab-images
  labset="$(mktemp -d)/labset"
  trap 'rm -rf "$(dirname "$labset")"' EXIT
  checker="$(bash scripts/checker-id.sh)"
  (cd backend && go run ./cmd/coursegen blocks verify --parallel 1 --artifact "$labset" --cache "$HOME/.cache/mindforge-lab-verify" \
     --checker-id "$checker")
  bash scripts/import-lab-artifacts.sh --target local "$labset"
fi

echo "Ready: make dev-k3s  →  https://${ts_host}:8443"
