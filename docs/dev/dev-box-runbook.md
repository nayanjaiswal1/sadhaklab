# Dev box runbook (hot reload on k3s)

Runs the backend (Air) and frontend (`next dev`) natively on the "ideapad" box, against services in its k3s cluster. To deploy into
a local cluster instead, see [local-k3s-dev.md](local-k3s-dev.md).

## Where it lives

`scripts/setup-dev-box.sh` (one time, safe to repeat), `scripts/dev-k3s.sh` (`make dev-k3s`), `scripts/tailscale-serve.sh`,
`scripts/e2e-dev-lab.sh`. `scripts/start-dev-ideapad.ps1` is the variant that runs the app on Windows and the rest on the box.

| Piece | Address on the box | Why this way |
|---|---|---|
| Frontend | `127.0.0.1:3000`, tailnet `https://<host>:8443/` | Nothing is open to the LAN. Port 443 belongs to Traefik |
| Backend | `127.0.0.1:8090` | 8080 is often taken |
| labproxy, native | `127.0.0.1:18081`, tailnet `/lab-ws` | The cluster's labproxy reads its own database and cannot see dev lab sessions |
| Postgres, forwarded | `127.0.0.1:15432`, database `mindforge_dev` | A separate database, because the baseline migration hard-codes `public.`. A loopback address counts as local, so fixtures seed on every boot |
| MinIO, forwarded | `127.0.0.1:19000` | `backend/.env`: `MINIO_ENDPOINT=127.0.0.1:19000`, `MINIO_USE_SSL=false` |
| Piston, forwarded | `127.0.0.1:2000` | Namespace `mindforge-piston` |
| Redis | `REDIS_URL` in `backend/.env` | Backend and labproxy must share it, or lab tokens look revoked |

## Steps

1. Clone the repo on the box and copy `.env` and `backend/.env` from the main machine. They are gitignored and hold secrets.
2. `bash scripts/setup-dev-box.sh`. It keeps the old file as `backend/.env.bak.<time>` when it changes the database.
3. `make dev-k3s`, then open the address the setup printed. Over SSH, start it with `setsid nohup ... > ~/dev-k3s.log 2>&1 &`, or it
   stops with the session.
4. Without Tailscale: `ssh -L 3000:localhost:3000 -L 18081:localhost:18081 user@box`, then `http://localhost:3000`. This needs the default
   `NEXT_PUBLIC_LAB_PROXY_URL` (`ws://localhost:18081`).

Never use `tailscale funnel`: it opens the box to the internet. Never `source backend/.env`: an unquoted `&` in a URL cuts the line,
and exported values then override the file, because `godotenv` does not replace existing variables. Read one value with `grep`.

## Check

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8090/health      # backend
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:18081/health     # labproxy
kubectl get pods -n mindforge-labs                                        # lab and build pods
kubectl describe node | grep -A6 'Allocated resources'                    # free CPU
bash scripts/e2e-dev-lab.sh                                               # login, start a lab, run a command
```

## Problems and fixes

### Environment and cluster

| Symptom | Fix |
|---|---|
| `kubectl` prints HTML or refuses to connect | It fell back to `localhost:8080`. Set `KUBECONFIG=~/.kube/config`; a `.env` copied from Windows carries a wrong path |
| "We couldn't reach the server" or sign-in unavailable | The backend is down. Check `/health`; run `backend/tmp/server.exe` in the foreground to see the error |
| UI talks to the wrong service | `PORT=8090` in `backend/.env`, `BACKEND_URL=http://127.0.0.1:8090` in `frontend/.env.local` |
| `required secret env var is not set key=LAB_TOKEN_SECRET` | It must equal the cluster's value and differ from `JWT_SECRET`; setup copies it |
| `minio: ensure bucket failed` | The MinIO forward or its pod is down, or `MINIO_ENDPOINT` is not `127.0.0.1:19000` |
| `pkill -f "make dev-k3s"` over SSH kills the SSH command | Use `pkill -f "[m]ake dev-k3s"` |
| `pkill` may not stop `next-server` | That process belongs to a cluster pod; leave it |
| `make migrate` or `make seed` says the container is not running | They use the Docker Postgres. Not needed here: the backend migrates and seeds on boot |

### Frontend

| Symptom | Fix |
|---|---|
| Edits never appear, HMR websocket blocked | Put the host in `NEXT_ALLOWED_DEV_ORIGINS` (`frontend/.env.local`, comma-separated) and restart |
| CSP error for an inline script, always the same hash | A browser extension; confirm in a private window |
| Passkey `SecurityError` | The passkey belongs to another domain; use the password |

### Labs

| Symptom | Fix |
|---|---|
| Terminal says "Connection lost", page works | The browser connects straight to labproxy. Set `NEXT_PUBLIC_LAB_PROXY_URL=wss://<host>:8443/lab-ws` and restart; the value is read at build time |
| Session stuck in `provisioning`, pod `Pending`, `Insufficient cpu` | The node has no free CPU; end other labs or builds |
| `lab_image_not_allowed` | `org_settings.labs.allowed_images` must list every image in use; `dev_seed.sql` sets it |
| "Lab not available yet" on a platform debug lab | It was never verified and imported: [local-k3s-dev.md](local-k3s-dev.md), "Platform debug labs on the dev box" |
| Course missing | Courses are rows published from `content/bundles/<slug>`; commit the bundle, then publish it |

### Accounts, email, two-factor

Dev accounts are created at the top of `backend/db/fixtures/dev_seed.sql`, dev database only. `student@`, `instructor@` and
`mentor@sadhaklab.in` need no two-factor; `orgadmin@` and `admin@sadhaklab.in` do.

With `ENV=development`, mail goes only to addresses listed in `DEV_EMAIL_ALLOWLIST` (`name+tag@` is a different address). Others are
logged as `suppressed (dev)`, without the token.

Before any change below, check that the target is the dev database:

```bash
DB=$(grep -m1 '^DATABASE_URL=' backend/.env | cut -d= -f2-)
echo "$DB" | sed -E 's#.*@([^/?]+)/([^?]+).*#target: \1 / \2#'      # expect 127.0.0.1:15432 / mindforge_dev

# reset two-factor for the dev admin; the next sign-in shows enrolment
psql "$DB" -v ON_ERROR_STOP=1 -c "
delete from user_mfa_recovery_codes where user_id=(select id from users where email='admin@sadhaklab.in');
delete from user_mfa where user_id=(select id from users where email='admin@sadhaklab.in');"

# mark an address as verified
psql "$DB" -c "update users set email_verified = true where email = 'someone+tag@example.com'"
```

## Limits and open problems

- `DEV_SEED_REMOTE_DB=true` seeds fixtures into a remote dev database. It adds accounts with a known password, so never point it at
  one that holds real data.
- Two-factor stays mandatory for admins in development. Making it optional is a security decision that has not been taken.
- If terminal output with `DATABASE_URL` was pasted anywhere, change that password.
