#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
env_file="$root/backend/.env"
PG_LOCAL_PORT=15432
LABPROXY_LOCAL_PORT=18081
export PATH="$HOME/.local/node/bin:$HOME/.bun/bin:$PATH"

command -v node >/dev/null || { echo "node not found (Next under bun cannot load its hashed externals) — run scripts/setup-dev-box.sh" >&2; exit 1; }
command -v bun >/dev/null || { echo "bun not found — run scripts/setup-dev-box.sh" >&2; exit 1; }

unset $(grep -E '^[A-Z_][A-Z0-9_]*=' "$env_file" | cut -d= -f1)

export KUBECONFIG="$HOME/.kube/config"

load_env() { while IFS= read -r line; do export "$line"; done < <(grep -E '^[A-Z_][A-Z0-9_]*=' "$env_file"); }

pkill -f "kubectl port-forward" || true
pkill -f "cmd/labproxy" || true
sleep 1

fwd() { while true; do kubectl port-forward "$@" || true; sleep 2; done; }

if command -v tailscale >/dev/null && ! tailscale serve status 2>/dev/null | grep -q ':8443'; then
  echo "warning: tailnet :8443 serve is not configured; run once: bash scripts/tailscale-serve.sh" >&2
fi

trap 'kill 0' EXIT
fwd -n mindforge svc/postgres "$PG_LOCAL_PORT":5432 &
fwd -n mindforge-piston svc/piston 2000:2000 &
fwd -n mindforge svc/minio 19000:9000 &

(
  load_env
  origin="$(grep -m1 '^NEXT_ALLOWED_DEV_ORIGINS=' "$root/frontend/.env.local" 2>/dev/null | cut -d= -f2- || true)"
  allowed_origins="${origin:+https://$origin,https://$origin:8443}"
  export LABPROXY_PORT="$LABPROXY_LOCAL_PORT" LABPROXY_DB_URL="$DATABASE_URL" LABPROXY_REDIS_URL="$REDIS_URL" \
         LABPROXY_JWT_ISSUER=mindforge-labproxy LABPROXY_PREVIEW_DOMAIN=localhost \
         LABPROXY_PUBLIC_PATH_PREFIX=/lab-ws LABPROXY_IDE_PATH_MODE=true \
         LABPROXY_ALLOWED_ORIGINS="$allowed_origins"
  cd "$root/backend" && until (exec 3<>/dev/tcp/127.0.0.1/"$PG_LOCAL_PORT") 2>/dev/null; do sleep 1; done
  exec go run ./cmd/labproxy
) &

(
  cd "$root/backend" && until (exec 3<>/dev/tcp/127.0.0.1/"$PG_LOCAL_PORT") 2>/dev/null; do sleep 1; done
  exec go run github.com/air-verse/air@latest -c .air.toml
) &
(cd "$root/frontend" && bun install --frozen-lockfile && until (exec 3<>/dev/tcp/127.0.0.1/8090) 2>/dev/null; do sleep 1; done && bun run dev -H 127.0.0.1) &
wait
