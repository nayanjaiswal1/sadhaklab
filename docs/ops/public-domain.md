# Public domain on the ideapad cluster

How `sadhaklab.in` reaches the single-node k3s cluster, and how to add a domain.

## Where it lives

```
browser -> Cloudflare (TLS, DNS, www -> apex 301) -> tunnel `sadhaklab` (outbound only)
  -> cloudflared (ns cloudflared) -> http://traefik.kube-system:80 -> Gateway `mindforge` (public.host, plain HTTP)
  -> HTTPRoute: /api /oauth /.well-known /mcp -> backend, /lab-ws -> labproxy, /mindforge -> object store, / -> frontend
```

| What | Where |
|---|---|
| Cluster config | `k8s/chart/mindforge` + `values-ideapad.yaml` |
| Tunnel route, DNS, redirect, Turnstile hostname | Cloudflare, created by `scripts/add-domain.py` |
| Secrets | `k8s/secrets.ideapad.env` in the checkout -> Secret `mindforge-secrets`; never in git |
| Frontend image | built by `scripts/deploy-by-hand.sh` with the domain baked in |

The cluster also answers the LAN name `mindforge.ideapad.local` (self-signed TLS).

## Steps
Add a domain. Once: create a Cloudflare API token (Account Settings:Read, Cloudflare Tunnel:Edit, Turnstile:Edit,
Zone:Edit, DNS:Edit, Single Redirect:Edit) and save it as `<secrets dir>/CLOUDFLARE_API_TOKEN`.

```bash
export CLOUDFLARE_API_TOKEN=$(cat "$SECRETS_DIR/CLOUDFLARE_API_TOKEN")
scripts/add-domain.py example.com            # zone, tunnel route (apex + www), DNS, redirect, Turnstile host; safe to re-run
bash scripts/deploy-by-hand.sh example.com   # on the ideapad: build with the domain, helm upgrade
```

Then by hand:
1. Registrar (GoDaddy): set the printed Cloudflare nameservers (active usually within 1-2 hours).
2. Google Cloud console, Auth Platform, Clients, MindForge: origin `https://<domain>`, redirect URI
   `https://<domain>/api/auth/google/callback`.
3. Only if GitHub sign-in is enabled (no OAuth app exists today): callback `https://<domain>/api/auth/github/callback`.

## Rules
- Never `kubectl patch` or `kubectl edit` a chart-managed object: the next `helm upgrade` reverts it.
- The tunnel route must be `http://` (Traefik port 80 is plain HTTP).
- The frontend is rebuilt per host: `NEXT_PUBLIC_*` values and the CSP derived from them are inlined, so an image built for
  another host hits the wrong websocket and CSP blocks it. Backend and frontend ship from one commit.
- `config.ENV: production`: secure cookies, real email, Turnstile and SMTP required, no dev fixtures. The backend container
  alone gets the public `BACKEND_URL` (OAuth redirects, MCP URL); the ConfigMap keeps the internal one for the frontend proxy.
- `SIGNUP_MODE: closed` is only the initial value; the switch at `/platform/access-requests` (`platform_settings`) wins.
  While closed, only `SIGNUP_ALLOWED_EMAILS` and holders of a live org or batch invite can register; others request access.
- Inbound mail: Cloudflare Email Routing catch-all forwards every `@sadhaklab.in` address to the owner's inbox (seeded
  accounts and the contact addresses in `values-ideapad.yaml`). Outbound is Brevo, `noreply@sadhaklab.in`.
- Data services are single-node `local-path` volumes; backups: [backup-dr.md](backup-dr.md).

## Undo
Move off this cluster: set the registrar nameservers back to `ns1/ns2.vercel-dns.com`; Vercel keeps serving the old site and
nothing in the cluster changes (not verifiable from the repo: confirm the Vercel site still exists first).

## Limits and open problems
- One `public.host` per release; a second simultaneous domain needs `public.host` to become a list in the chart.
- A frontend build on the box has failed before in `next/font/google` (Turbopack). If it recurs, build on another machine and
  deliver with `scripts/deploy-remote-k3s.sh` with `DEPLOY_ENV=ideapad PUBLIC_HOST=<domain>` (default env is `dev`).
