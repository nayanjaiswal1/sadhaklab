# Environment variables

What a variable means, safe values, how to make secrets, and traps. The full list with defaults and where each is read is
generated: [docs/index/env.md](docs/index/env.md) (durations and frontend server variables may be missing there; grep
`backend/internal/config/config.go`). Lab capacity, lab agent, Piston/Judge0 limits and retention have their table in
[docs/core/infrastructure.md](docs/core/infrastructure.md). Production (Kubernetes) values: `k8s/chart/mindforge/values*.yaml`
and the Secret built from `k8s/secrets.env.example`; the Secret wins for a key in both.

## Files

Never commit a filled-in file; only the `*.example` templates are in git.

| File | Read by | Template |
|---|---|---|
| `.env` | `docker-compose.dev.yml` (interpolation) | `.env.example` |
| `.env.prod` | `docker-compose.prod.yml` | `.env.prod.example` |
| `backend/.env` | Go server, in Compose and run natively | `backend/.env.example` |
| `frontend/.env.local` | Next.js dev server and frontend container | `frontend/.env.example` |

- In Compose dev, `DATABASE_URL`, `REDIS_URL` and `LAB_TOKEN_SECRET` come from the root `.env`. Keep them equal to `backend/.env`,
  or the native backend and labproxy disagree.
- Containers cannot reach the host's `localhost`: use the hosts `postgres` and `redis`, or remote servers.
- `mindforge_postgres_dev` starts only as a dependency of `adminer`, and nothing starts `mindforge_redis_dev`. Start them
  yourself if your URLs point at them.

## Secrets

`JWT_SECRET`, `LAB_TOKEN_SECRET`, `COOKIE_SECRET`, `PRESENCE_ID_SECRET`, `DIGEST_UNSUBSCRIBE_SECRET`: `openssl rand -hex 32`.
`ENCRYPTION_KEY` must be exactly 32 bytes (AES-256-GCM): `openssl rand -hex 16`. The backend exits if one is missing, under
32 bytes or starts with `change_me`; `LAB_TOKEN_SECRET` must always differ from `JWT_SECRET`; with `ENV=production` all six
must differ. Use different values per environment.

- Rotate `JWT_SECRET` and `ENCRYPTION_KEY` by moving the old value to `JWT_SECRET_PREVIOUS` / `ENCRYPTION_KEY_PREVIOUS`.
- `LAB_TOKEN_SECRET` is shared with labproxy and signs lab tokens. labproxy never receives `JWT_SECRET`.
- `DIGEST_UNSUBSCRIBE_SECRET` signs one-click unsubscribe links, built on `BACKEND_URL` (must be public). Rotating it
  invalidates every link already emailed. `scripts/deploy-k8s.sh` generates it, `PRESENCE_ID_SECRET` and `METRICS_TOKEN` on
  the first deploy and keeps the live values.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:` or `https://`): all three or none; unset turns web push off.
  Generate once with `npx web-push generate-vapid-keys`. Rotating orphans every browser subscription.
- `METRICS_TOKEN`: bearer token for `/metrics`, which returns 404 in production when it is unset.
- `REFRESH_REUSE_GRACE` (30s): a refresh token presented again within this time counts as a multi-tab race and gets the same
  successor; after it, reuse revokes the whole token family. Raise it if throttled tabs hit "Session reuse detected", but keep
  it short: a stolen rotated token is honoured for the same time.

## Server

- `ENV`: `development`, `staging` or `production`. Everything except `development` counts as production for cookies, email,
  CAPTCHA and the payment stub. `production` also refuses `localhost` in `FRONTEND_URL`, `BACKEND_URL` and `MINIO_ENDPOINT`.
- `DEFAULT_ORG_ID`: the org self-registered users join, seeded in `001_baseline.sql`. Do not change it without reseeding.
- `FRONTEND_URL`: redirect target after sign-in, and the source of the WebAuthn RPID and origin. Changing its host stops every
  passkey registered under the old one, including when it points at a dev tunnel.
- `HTTP_READ_HEADER_TIMEOUT` bounds request headers only. There is deliberately no whole-request read deadline: it would cancel
  requests still running.
- Database pool size, lifetimes and statement timeout are query parameters on `DATABASE_URL`:
  [docs/ops/database-scaling.md](docs/ops/database-scaling.md).
- Production Redis needs `REDIS_PASSWORD` and the same password inside `REDIS_URL` (`redis://:<password>@host:6379/0`).
- `PUBLIC_MCP_RATE_LIMIT_MAX` is the per-IP budget of the no-sign-in `/mcp/public`, per `PUBLIC_RATE_LIMIT_WINDOW`.

### Client IP (backend and frontend)

Sign-in records, sessions, org IP allowlists and per-IP rate limits need the browser's address, not the proxy's.

- `TRUSTED_PROXY_CIDRS`: peers whose `X-Forwarded-For` / `X-Real-IP` are believed. The default trusts all private ranges; in a
  cluster set it to the ingress Pod CIDR. Lab Pods cannot reach the backend (labs NetworkPolicy denies RFC1918 egress).
- `TRUSTED_CLIENT_IP_HEADER` (production: `CF-Connecting-IP`): the header the edge sets to the browser's IP. The frontend server
  forwards it as `X-Forwarded-For`; the backend also reads it, only from a trusted peer. Set it only where every public request
  passes that edge: anyone who reaches the origin directly could send their own.
- `TRUSTED_COUNTRY_HEADER` (production: `CF-IPCountry`): same rule; used by per-course country rules. Unset = country unknown.
- `GEO_UNKNOWN_COUNTRY_POLICY`: `closed` (default) refuses a course with country rules when the country is unknown (missing,
  `XX`, Tor `T1`); `open` lets it through. Courses without rules are unaffected.

## Sign-in providers

A blank client id or secret disables the provider. Register callbacks exactly: `<BACKEND_URL>/api/auth/{google,github,linkedin}/callback`
(Google Cloud Console, GitHub Developer Settings; LinkedIn needs the "Sign In with LinkedIn using OpenID Connect" product).
`NEXT_PUBLIC_{GOOGLE,GITHUB,LINKEDIN}_OAUTH_ENABLED` only controls the button; set `"true"` once the backend has the id and secret.

CAPTCHA (Cloudflare Turnstile): `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are required outside development; in development
either one empty turns it off. The frontend reads the site key at request time, so changing it needs no rebuild.
`CAPTCHA_DISABLED=true` is the one off switch; the backend refuses to start with it in production. `CAPTCHA_BYPASS_SECRET` must be equal on
backend and frontend server; it lets demo login and admin password reset skip the widget. Empty = no bypass.

`SIGNUP_MODE` is only the initial value; a super admin switches it at `/platform/access-requests`. `closed` lets in only
`SIGNUP_ALLOWED_EMAILS` and invitees.

## Meeting links (Google Meet / Zoom)

All four are optional; a provider missing either value is not offered. Redirect URL for both:
`<FRONTEND_URL>/api/meetings/callback`. How it works: [docs/collab/session-booking.md](docs/collab/session-booking.md).

- `GOOGLE_MEET_CLIENT_ID` / `_SECRET`: Google Cloud OAuth client (Web application) with the Calendar API, scope
  `https://www.googleapis.com/auth/calendar.events`. An app in "Testing" mode loses its refresh token after 7 days: publish it.
- `ZOOM_CLIENT_ID` / `_SECRET`: Zoom Marketplace app with user-managed OAuth, scopes `meeting:write:meeting`,
  `meeting:read:meeting`, `meeting:read:list_meetings`, `meeting:update:meeting`, `meeting:delete:meeting`.

## Email (SMTP)

- Dev: Mailpit (`docker run -p 1025:1025 -p 8025:8025 axllent/mailpit`) with `SMTP_HOST=localhost SMTP_PORT=1025`. With
  `ENV=development` mail is only logged (`DEV EMAIL: ...`), except to addresses in `DEV_EMAIL_ALLOWLIST`.
- Production: a transactional provider; `EMAIL_FROM` must be verified there. The backend refuses `SMTP_HOST=localhost`.
- `BREVO_WEBHOOK_SECRET` authenticates `POST /api/webhooks/email/brevo`. In Brevo add the header
  `Authorization: Bearer <secret>` and subscribe to delivered, hard and soft bounce, blocked, invalid and spam. Unset: the endpoint
  answers 503 and `email_log` rows stay at "sent", so bounces are not detected. Plain SMTP never advances past "sent" either.
- `EMAIL_BREAKER_*` pause all sends after that many transient failures (state in Redis, per process if Redis is down).
  `EMAIL_ORG_MAX_PER_MINUTE` / `_PER_DAY` are overridable per org: `org_settings.jobs` keys `email_max_per_minute`,
  `email_max_per_day`.

## Frontend

- `NEXT_PUBLIC_*` values are baked into the browser bundle at build time: never put a secret in them. For the Compose image
  they are build args from the root `.env`, so keep them equal to `frontend/.env.local`.
- `BACKEND_URL` is server-to-server only. Leave `NEXT_PUBLIC_API_URL` empty behind the single Caddy origin (the browser calls
  `/api/...`); set an absolute origin only for a tunnel or another device.
- `MCP_PUBLIC_URL` (connector URL shown in settings) must match on both sides. `NEXT_PUBLIC_MEDIA_URL` must match
  `MINIO_PUBLIC_ENDPOINT`.
- Legal pages: `GRIEVANCE_OFFICER_NAME`, `GRIEVANCE_OFFICER_EMAIL`, `SECURITY_CONTACT_EMAIL`, `DPA_CONTACT_EMAIL`,
  `SUPPORT_CONTACT_EMAIL`.

## Payments (Stripe / Razorpay)

- Each gateway is optional and registers when `STRIPE_SECRET_KEY` or `RAZORPAY_KEY_ID` is set. Its webhook secret is then
  required, or startup fails: a checkout that can charge but never confirm is worse than none. With neither gateway,
  development uses a stub provider and every other environment has no checkout.
- `PAYMENTS_DEFAULT_PROVIDER`: used when a request names none (empty = the first registered). Gateway rules by country and
  currency, and selling subscriptions, are platform settings: [docs/money/billing.md](docs/money/billing.md).
- `PAYMENTS_CURRENCY`: the one platform currency (default `INR`). The gateway account must have it enabled. Every `*_cents`
  amount is its smallest unit (paise for INR).
- No `NEXT_PUBLIC_*` key is needed. `COUPON_RATE_LIMIT_*` is a brute-force guard on coupon codes, per user.

## Object storage (`MINIO_*`)

The store is RustFS; the names are old. Any S3-compatible store works.

- Browsers reach the store through Caddy, and presigned URLs are signed against `MINIO_PUBLIC_ENDPOINT`, so it must be the host
  browsers use: `DOMAIN` in production, no scheme. `MINIO_BUCKET` must match the bucket path in the Caddyfile. In Compose dev it is
  `localhost` (Caddy on port 80), not `:9000`, which is not published.
- `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` must match `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`.
- Two more private buckets: `MINIO_PRIVATE_BUCKET` (default `<MINIO_BUCKET>-private`; lab grader bundles, never make it public)
  and `<MINIO_BUCKET>-videos`, which the backend creates at startup, so the key must be allowed to.
- Keep `VIDEO_MAX_UPLOAD_MB` below any body limit in front of the store: Cloudflare Free and Pro stop at 100 MB.

## Labs

- `PISTON_URL` wins over `JUDGE0_URL`. With neither, coding answers wait for manual grading.
- `LABPROXY_DB_URL` uses the least-privilege `labproxy` role, not the app user. `LABPROXY_ALLOWED_ORIGINS` (origins allowed to
  open terminals) is required; labproxy exits without it.
- `LABS_GRADE_TIMEOUT` (4m) is the whole budget of one "Check my fix": over it 504 `grader_timeout`. Size it above the slowest
  real grader.
- `LABS_CLEANROOM_MAX_CONCURRENT` (4) is per backend process; use 2 on a 4-CPU node.
- `LABS_VALIDATION_CPU_REQUEST_PCT` / `_MEMORY_REQUEST_PCT` / `LABS_SESSION_CPU_REQUEST_PCT` (Kubernetes): request as a percentage of
  the limit. Below 100 the Pod is Burstable and is evicted first under node pressure.

### Live app preview (`LABPROXY_PREVIEW_DOMAIN`)

Required; labproxy exits without it. Each previewed port gets its own origin, `p<port>-<sessionID>.<domain>`.

- It must be a subdomain of `DOMAIN` (`labs.<DOMAIN>`), so `SameSite=Lax` holds for the preview redirect.
- Port and session share one DNS label because a wildcard certificate covers only one.
- Dev uses `localhost`: `*.localhost` is loopback and a secure context, so the `__Host-` cookie works over plain HTTP.
- The wildcard certificate needs DNS-01. Compose: `CADDY_DNS_PROVIDER` and `CADDY_DNS_API_TOKEN` (zone-edit token, Caddy built by
  `Dockerfile.caddy`). Kubernetes ignores both and expects a `letsencrypt-dns01` ClusterIssuer.

### Nested Docker

`LABS_NESTED_DOCKER_RUNTIME` (Docker) and `LABS_NESTED_DOCKER_RUNTIME_CLASS` (Kubernetes, an already registered RuntimeClass).
Treat such a sandbox as host root. Switches, images and risks: [docs/labs/labs.md](docs/labs/labs.md), "Nested Docker labs".

### `LABS_IMAGE_REGISTRY` (Kubernetes runtime only)

Where Pods pull lab images from, prepended as `<registry>/<image>`. Content and `LABS_IMAGE_PROFILES` always use bare names
(`mindforge/lab-k8s:1.31`), never the registry. Empty = the image must already be in the node's containerd. Use the value that
`REGISTRY` had in `scripts/push-lab-images.sh` (local default `localhost:5000`).

## AI

- `LLM_PROVIDER`: `disabled` (default), `anthropic` or `gemini`; anything but `disabled` without `LLM_API_KEY` stops startup.
- `LLM_MODEL` must belong to the provider. Otherwise the backend logs an error and uses the provider default, unless
  `LLM_BASE_URL` points at a gateway (OpenAI-compatible, gemini only).
- `LLM_PRICES`: JSON, USD per million tokens by model name prefix, longest prefix wins:
  `{"claude-sonnet-4-6": {"input": 3, "output": 15}}`. Unlisted models cost `LLM_COST_INPUT_PER_MTOK` / `LLM_COST_OUTPUT_PER_MTOK`.
  An invalid value stops startup.
- `LLM_GLOBAL_DAILY_BUDGET_USD` (0 = off): at the cap, org AI calls stop until midnight UTC and platform admins are alerted
  once. Per-org monthly budgets are set at `/platform/ai-usage`, not by env.
- `DIGEST_USER_MONTHLY_BUDGET_USD` / `DIGEST_GLOBAL_MONTHLY_BUDGET_USD` are a runaway guard for the nightly digest, not rationing.
- Embeddings (`EMBED_*`) are independent of `LLM_PROVIDER` and find duplicates for the AI connector
  ([docs/integrations/ai-connector.md](docs/integrations/ai-connector.md)); unset = trigram matching only. `EMBED_BASE_URL`
  without `EMBED_MODEL` stops startup. `EMBED_DUP_THRESHOLD` (0.88) and `EMBED_RELATED_THRESHOLD` (0.78, must not be higher) are
  uncalibrated: tune them per model. Changing the model re-embeds lazily.

## Operations

- `POSTHOG_API_KEY`: when set, the first time a person sees an experiment goes to PostHog with a keyed hash instead of the user
  id, no name or email. Unset, nothing is sent.
- `OPS_BACKUP_STALE_HOURS` (0 = off, 26 in `.env.prod.example`): alert when no good backup is that recent or the last restore
  drill failed ([docs/ops/backup-dr.md](docs/ops/backup-dr.md)). `BACKUP_ALERT_WEBHOOK`: URL posted to when a backup or restore fails.
- `RETENTION_*_DAYS`: 0 disables deletion.
- `DOMAIN`: must have DNS pointing at the server before the first deploy, or the certificate fails.
- `GRAFANA_ADMIN_PASSWORD`: Compose production only; goes straight to the Grafana container.
- `DEV_SEED_REMOTE_DB=true` loads dev fixtures into a non-local database. Only for a throwaway dev branch, never a shared one.

## Other variables in the templates

| Variable | Meaning |
|---|---|
| `CORS_EXTRA_ORIGINS` | Extra allowed origins, comma-separated (the Caddy dev proxy) |
| `NEXT_ALLOWED_DEV_ORIGINS` | Dev only: hosts allowed to load hot reload (LAN IP, Tailscale name) |
| `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED` | Shows or hides the button only |
| `ANTICHEAT_SIMILARITY_THRESHOLD` | Jaccard score (0,1] that flags an accepted answer as similar; default 0.9 |
| `EMAIL_BREAKER_THRESHOLD`, `EMAIL_BREAKER_COOLDOWN` | Consecutive temporary failures before sending pauses, and for how long |
| `EMAIL_THROTTLE_BACKOFF` | Shortest re-queue delay after a provider 4xx or 429 |
| `EMAIL_ORG_MAX_PER_MINUTE`, `EMAIL_ORG_MAX_PER_DAY` | Send caps per organization; `org_settings.jobs` overrides them |
| `INVITE_SEND_DELAY` | Pause between sends inside a bulk invite chunk |
| `LABS_SNIPPET_DAILY_LIMIT` | `POST /api/labs/run` calls per user per day; default 200 |
| `LABS_FREE_POOL_MAX_CONCURRENT` | Hosted lab sessions at once for free-tier individuals; default 30, 0 means no cap |
| `LABS_HOST_MONTHLY_COST_PAISE` | Fixed monthly lab host cost, used on `/platform/lab-economics` |
| `LAB_BUILDS_PER_USER_DAY` | Instructor builds per rolling day |
| `LAB_VERIFY_PARALLEL_PER_ORG` | Verification sandboxes per organization, across workers |
| `LAB_BUILD_VALIDATE_PODS_MAX` | Validation sandboxes across all workers; 1 CPU each, size to spare lab-node CPU |
| `LAB_BUILD_DEADLINE` | Waiting longer than this for capacity fails the build as an infrastructure error |
| `LABS_POD_UNSCHEDULABLE_GRACE` | Kubernetes: how long an unschedulable validation Pod may wait |
| `LABS_STORAGE_QUOTA_ENABLED` | Docker: default true; false only on Docker Desktop, which cannot enforce it |
| `LABS_AGENT_URL`, `LABPROXY_UPSTREAM` | Private address of the lab agent, and of labproxy as Caddy sees it |
| `LABPROXY_REDIS_URL` | Same value as `REDIS_URL` |
| `LABPROXY_DB_PASSWORD` | Password of the `labproxy` database role |
| `CLOUDFLARE_TUNNEL_TOKEN` | Zero Trust, Networks, Tunnels, your tunnel, token |
| `EMBED_API_KEY`, `EMBED_DIMS` | Bearer token when set; requested vector size, unset keeps the model's own |
