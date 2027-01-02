#!/usr/bin/env bash
set -euo pipefail
FRONTEND_PORT="${FRONTEND_PORT:-3000}"
LABPROXY_PORT="${LABPROXY_LOCAL_PORT:-18081}"
HTTPS_PORT=8443

tailscale status >/dev/null 2>&1 || sudo tailscale up
sudo tailscale set --operator="$USER"
tailscale serve --bg --https="$HTTPS_PORT" "http://127.0.0.1:$FRONTEND_PORT"
tailscale serve --bg --https="$HTTPS_PORT" --set-path=/lab-ws "http://127.0.0.1:$LABPROXY_PORT"
tailscale serve --https=443 off 2>/dev/null || true
tailscale serve status
