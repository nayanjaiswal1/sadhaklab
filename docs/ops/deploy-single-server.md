# Deploy: single server (Docker Compose)

Production on one server with Docker Compose. Not what runs the live site (that is Kubernetes,
[deploy-kubernetes.md](deploy-kubernetes.md)).

## Where it lives
`docker-compose.prod.yml`, `Caddyfile`, `.env.prod.example`, `scripts/deploy-prod.sh`; backups and restore:
[backup-dr.md](backup-dr.md).

## Steps
Needs Docker, Compose v2 and a domain pointing at the server. Caddy handles HTTPS; only 80/443 are published.

```bash
cp .env.prod.example .env.prod   # fill every value; placeholders are refused
make prod-deploy                 # build, create the mindforge-labs network, start, wait for backend health
```

## Rules
- `NEXT_PUBLIC_*` vars are baked at build time: rebuild after changing one.
- Piston runs `privileged: true`: use only on infrastructure you control.
- Back up the named volumes before any `docker compose down -v` (it deletes the data).

## Limits and open problems
- A new server cannot start: `docker-compose.prod.yml` uses `minio/minio:RELEASE.2024-11-07T00-52-20Z`, which is no longer
  on Docker Hub. A server that already has the image keeps working.
