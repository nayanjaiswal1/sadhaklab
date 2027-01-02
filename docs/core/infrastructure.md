# Infrastructure

Rules shared by every feature: AI calls, rate limits, retention, payments, outbound requests, lab isolation and
monitoring. Folders and packages are in [index/README.md](../index/README.md).

## Where it lives

- Env: [index/env.md](../index/env.md) lists every variable, [ENV_VARS.md](../../ENV_VARS.md) explains them. The
  variables below are explained only here.
- Compose files: `docker-compose.prod.yml` (app host) and `docker-compose.labhost.yml` (separate lab host). Kubernetes:
  `k8s/chart/mindforge`.

| Variable | Default | Meaning |
|---|---|---|
| `PISTON_TIMEOUT`, `JUDGE0_TIMEOUT`, `JUDGE0_TOKEN` | 30s, 30s, none | Code execution limits; the token is for Judge0 cloud |
| `ANTICHEAT_SIMILARITY_THRESHOLD` | 0.9 | Code similarity that raises a flag, above 0 and at most 1 |
| `ANALYTICS_RATE_LIMIT_MAX` / `_WINDOW` | 60 / 1m | Per user; the queries read a whole course |
| `LABS_RUNTIME`, `LABS_K8S_NAMESPACE` | `docker`, `mindforge-labs` | `docker` or `kubernetes` |
| `LABS_WARM_POOL_GLOBAL_MAX` | 20 | Warm sandboxes across all images, 0 turns warming off |
| `LABS_WARM_POOL_OVERRIDES` | none | `image=mode[:size]`, comma separated; mode `auto`, `fixed` or `off`. The first `=` splits. A bad value stops startup |
| `LABS_IMAGE_PROFILES` | none | `image:profile`, comma separated; the last `:` splits. Profiles: `nested-docker`, `debug-ide`, `cpu-burst` |
| `LABS_AGENT_URL`, `LABS_AGENT_CA_FILE`, `LABS_AGENT_CERT_FILE`, `LABS_AGENT_KEY_FILE` | none | Lab agent over mTLS. Without the URL the backend uses the local Docker daemon |
| `LABAGENT_*` | | Lab host only: listen address, server certificate, client CA, and the exact image names it may start |
| `LABPROXY_UPSTREAM` | `labproxy:8081` | Caddy only: where labproxy runs |
| `LABS_NETWORK_PER_SESSION` | true | One network per session, so learners cannot reach each other |
| `LABS_NETWORK_INTERNAL` | false | true removes all outbound traffic, which breaks `pip` and `npm` |
| `LABS_STORAGE_QUOTA_ENABLED` | true | Needs overlay2 on XFS with pquota, else the agent does not start. false only on a dev machine |
| `LABS_POD_UNSCHEDULABLE_GRACE` | 60s | Kubernetes: an unschedulable validation Pod fails after this; no retry is spent |
| `LAB_BUILDS_PER_USER_DAY` | 10 | Lab builds per instructor per day |
| `LAB_VERIFY_PARALLEL_PER_ORG` | 2 | Keep below `LABS_CLEANROOM_MAX_CONCURRENT`, or builds starve student Checks |
| `LAB_BUILD_VALIDATE_PODS_MAX` | 2 | Validation sandboxes across all workers. Size it to spare CPU |
| `LAB_BUILD_DEADLINE` | 6h | A build that waits longer for capacity fails as an infrastructure error |
| `LABS_FREE_POOL_MAX_CONCURRENT` | 30 | Running labs of free users, 0 = no cap. Over it: 429 `lab_capacity_reached`, and the page retries. Resuming is never blocked |
| `LABS_HOST_MONTHLY_COST_PAISE` | 0 | Used for cost per lab hour on `/platform/lab-economics` |
| `CLOUDFLARE_TUNNEL_TOKEN` | none | Compose only, required: the tunnel sends the app and preview hosts to Caddy |

## Rules

### Lab proxy isolation

labproxy sits on the lab network, so it must not be able to forge logins or read the app database.

- It never receives `JWT_SECRET`. `LAB_TOKEN_SECRET` signs lab tokens and derives the per-session terminal and IDE
  credentials; the backend exits if it is empty or equal to `JWT_SECRET`.
- `LABPROXY_DB_URL` must use the `labproxy` role. It can read `lab_sessions`, `lab_definitions`, `lab_build_variants` and
  `lab_attachments`, and update only `lab_sessions.last_active_at`. Do not grant it more.
- Migrations create the role without login. Once per environment, by hand:
  `ALTER ROLE labproxy LOGIN PASSWORD '<value from secrets store>';`
- The terminal limit (5 per user) is counted in Redis across all labproxy replicas.
- `last_active_at` can lag up to a minute: heartbeats go to Redis (`internal/labheartbeat`), and the minute jobs write
  them to Postgres.
- `lab.monitor_resources` kills a session that uses 90% CPU or more with no activity for 3 minutes, 5 checks in a row,
  and records it in `lab_abuse_flags`. Kubernetes has no CPU source, so this check does not run there.

### Host root and Docker

- The app host has no Docker socket. The backend (user 10001) calls `labagent` on the lab host over mTLS, and the agent
  starts only images on its allowlist.
- Postgres, Redis, the object store, Piston, Prometheus and Grafana publish no port. Keep it that way; use a temporary
  tunnel.
- `docker-compose.dev.yml` mounts the socket into the backend. Development only.

#### Residual host-root risk

- Piston stays `privileged: true` under Compose because its sandbox needs cgroup, namespace and mount rights. It sits on
  the `mindforge_piston` network, shared only with the backend, so it has no path to Postgres, Redis or the object store.
  On Kubernetes it can run under sysbox ([labs.md](../labs/labs.md#piston-sandbox)).
- The lab agent holds the Docker socket, so a compromised agent is root on the lab host. That is why the lab host is a
  separate machine.

### Platform lab artifacts

- Platform labs are verified outside the app (`scripts/ci-lab-artifacts.sh`) and imported on deploy
  (`scripts/import-lab-artifacts.sh`, which runs `/app/coursegen` in the backend image). The app never builds them.
- The import is refused when the labset was verified against another lab image.
- **A labset holds graders and solutions.** Never archive, publish or upload it anywhere but the private bucket. Only
  `lab-reports/` may be shared.

### AI calls

- Generate once, store the result and serve it from the database. Opening a lesson or a quiz never calls a model.
- No AI call for anonymous visitors: cost control.
- Every call goes through the shared provider (`internal/aimodels`), which applies the per-user caps, budgets and usage
  log. Do not create a provider client in a feature.
- A feature's `Feature` name must match a prefix in `internal/aimodels/tasks.go`, or it uses the default model.
- Keys, models, prices and backups change at `/platform/ai-usage/settings` without a deploy. The `LLM_*` variables are
  the fallback when nothing is saved there.
- `LLM_GLOBAL_DAILY_BUDGET_USD` stops calls that belong to an organization. Calls without one are counted but not
  stopped.

### Rate limits

- Sliding window in Redis with one Lua script, so a count can never be left without an expiry. If Redis is down, each
  replica counts in memory: requests are still limited, but per replica.
- 429 answers carry `Retry-After`.
- Routes without sign-in get a per-IP budget by path prefix (`RateLimitPaths` in `internal/api/router.go`). Add a new
  public prefix there.
- Limit signed-in calls per user and not per IP: server-side calls all come from the Next.js address, so one attacker
  could use up the budget of everybody.

### Outbound SSRF guard

Every request to a URL that a user or admin supplied must use kit `netguard` (`NewHTTPClient` or `GuardedTransport`).
It allows only http and https, checks every resolved IP against the denylist and connects to that same IP, limits
redirects and checks each hop. Denied ranges: kit `docs/platform.md#netguard`.

### Payments

- Only the gateway-signed webhook (`POST /api/payments/webhooks/{provider}`) completes a purchase and gives access. The
  redirect back to the site proves nothing.
- Content access is checked separately on every read, so a lost webhook means no access and never free access.
- Startup fails if a gateway key is set without its webhook secret. The stub provider never runs in production.
- Prices are integers in the smallest unit of `PAYMENTS_CURRENCY`. The frontend gets the currency from
  `GET /api/public/payments/config`; do not copy it into a `NEXT_PUBLIC_` variable.
- Webhooks are deduplicated in `payment_events`. When processing fails, answer non-2xx and leave the event unprocessed so
  the gateway sends it again. `payments.reconcile` alerts on rows older than `PAYMENT_RECONCILE_STALE_MINUTES`.

#### Reversals

- A full refund or dispute ends the enrollment and releases the coupon. A partial one keeps access
  ([billing.md](../money/billing.md)).
- For a credit pack only unspent credits are taken back, so the balance never goes negative. The rest is recorded in
  `purchases.granted.reversal_shortfall`.
- An admin refund saves `refunding` before calling the gateway. A crash then leaves a row that can be retried, not a
  refunded payment marked `completed`.

### Data retention

`retention.purge` deletes each class in its own transaction, so one failure does not stop the others. 0 turns a class
off. The reason is the DPDP Act; log classes stay at or above the 180 days CERT-In asks for.

| Class | Variable | Days |
|---|---|---|
| Audit logs except MCP | `RETENTION_AUDIT_DAYS` | 730 |
| MCP action log | `RETENTION_MCP_ACTION_DAYS` | 180 |
| `auth_events` | `RETENTION_AUTH_EVENTS_DAYS` | 365 |
| `attempt_events` (proctoring) | `RETENTION_ATTEMPT_EVENTS_DAYS` | 730 |
| `xp_events` | `RETENTION_XP_EVENTS_DAYS` | 730 |
| Lab AI interactions | `RETENTION_LAB_AI_DAYS` | 180 |
| AI usage per call, per day | `RETENTION_AI_USAGE_RAW_DAYS`, `RETENTION_AI_USAGE_DAILY_DAYS` | 30, 730 |
| Public test candidate identity and answers (set to null, attempt kept) | `RETENTION_PUBLIC_CANDIDATES_DAYS` | 180 |
| Ended MCP connections | `RETENTION_MCP_CONNECTION_DAYS` | 90 |
| Finished jobs and webhook deliveries; dead jobs; idempotency keys; product events | fixed in code | 30; 90; 2; 730 |

A new table that keeps personal data or grows without end needs a step in `retention_purge.go`.

### Observability

- Logs: `log/slog`. Metrics: `GET /metrics`, labelled by route pattern and not by raw path, because ids in a label would
  create endless series.
- `/metrics` needs `Authorization: Bearer METRICS_TOKEN`. Without the token it answers 404 outside local development, so
  a missing secret cannot expose it.
- On k3s every deploy path runs `scripts/setup-monitoring.sh`; its failure never blocks a deploy. Loki keeps pod logs for
  7 days after the pod is gone. Example: `{namespace="mindforge", app="backend"} |= "/mcp"`.
- Alerts: [runbooks/alerts.md](../ops/runbooks/alerts.md). Compose has dashboards only.
- Postgres, Redis and the object store restart only when the Secret changes (`mindforge.secretRollAnnotations`). Do not
  add the ConfigMap checksum to them, or every deploy restarts them.

## Limits and open problems

- Uploads go straight to the object store with an S3 POST policy, so an upload that is never attached to a row stays
  there. Nothing in this repo sets a bucket lifecycle rule. If one is added, never expire by age the files that rows
  still use.
- No distributed tracing: the backend is one process.
