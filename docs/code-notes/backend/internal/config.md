# backend/internal/config

## captcha.go

### `func resolveCaptcha`
Both Turnstile keys are set or both empty, so widget and API cannot disagree. Missing or Cloudflare test keys fail
startup outside development. `CAPTCHA_DISABLED=true` is refused when ENV is exactly `production` (staging may).

## llm.go

### `func resolveLLMModel`
The chart's ConfigMap sets LLM_MODEL while the provider usually comes from the Secret, so a model of the wrong
vendor is logged and replaced by the provider default. Not checked when LLM_BASE_URL is set (gateways rename).

## config.go

### `type Config`
- `TrustedProxyCIDRs`: forwarding headers from other peers are ignored, or clients mint rate-limit buckets.
- `TrustedClientIPHeader`: behind the Cloudflare tunnel Traefik rewrites X-Forwarded-For to the cloudflared pod,
  so the edge header (CF-Connecting-IP) is needed; believed only from a trusted peer.
- `LabTokenSecret` is separate from `JWTSecret` so labproxy cannot forge login tokens.
- `*Previous` secrets are accepted for verify/decrypt only, during one rotation window.
- `DigestUnsubscribeSecret`: rotating it kills every unsubscribe link already sent.
- `SignupMode` is only the initial value; a UI-saved `platformsettings` value wins.
- `CORSExtraOrigins` does not change WebAuthn or OAuth, which use FrontendURL. `MCPPublicURL` is separate from
  BackendURL because OAuth callback URLs are registered with providers under BackendURL.
- `BrevoAPIKey`: HTTPS mail for hosts blocking SMTP. Empty `BrevoWebhookSecret` disables the webhook (503).
- `MetricsToken` empty closes /metrics in production.
- Coupon attempts are rate limited: codes are guessable and preview/checkout reveal whether one exists.
- `LAB_VERIFY_PARALLEL_PER_ORG` must stay below `LABS_CLEANROOM_MAX_CONCURRENT`, or builds starve student Checks.
- `LabBuildValidatePodsMax` and per-org verify limits are Redis semaphores across all workers.
- `LabsSessionUnschedulableGrace` 0 waits the whole provisioning deadline (autoscaling cluster); set seconds on a
  fixed-size node.
- `LabsValidation*RequestPct` below 100 makes validation pods Burstable (evicted first); student pods keep memory
  requests == limits (`LabsSessionCPURequestPct` lowers only the CPU request).
- `LabsGradeTimeout` must cover the slowest real grader on a loaded host.
- `HTTPReadHeaderTimeout` only: a whole-request ReadTimeout would cancel `r.Context()` mid-handler.
- `LabsStorageQuotaEnabled` defaults on so no host lacks a disk cap by accident (needs overlay2 on XFS pquota);
  Docker Desktop turns it off.
- `LabsWarmPoolOverrides` is operator-only: the pool is shared by all tenants. Parsed by
  `labs.ParseWarmPoolOverrides`.
- `LabsImageProfiles`: an elevated profile (`nested-docker`) applies only if the org's
  `org_settings.labs` `allowed_images` also lists the image. Treat such a container as potentially host-root: isolated
  lab host or node pool only (`docs/labs/labs.md`). Unknown profile names fail startup.
- Nested labs on Kubernetes require `LabsNestedDockerRuntimeClass`; on Docker, `LabsNestedDockerRuntime` empty
  means the rootless-dind flags.
- `LabsImageRegistry` is prefixed after profile classification and only by the Kubernetes runtime.
- `MinioPublicEndpoint` must be set when the endpoint is a Docker-only hostname.
- `MinioPrivateBucket` must never be public-read or presigned: it holds grader bundles with hidden tests and
  solutions. The public bucket grants anonymous GetObject.
- ponytail: `EMBED_DUP_THRESHOLD` 0.88 / `EMBED_RELATED_THRESHOLD` 0.78 are uncalibrated; tune per embedding model.
- Audit-trail retention defaults respect the 180-day CERT-In minimum.
- A payment gateway with a secret key but no webhook secret fails startup (it could charge and never confirm).
- `*_cents` amounts are the smallest unit of `PaymentsCurrency` (paise), passed to gateways unscaled.

### `func Load`
ENV is whitelisted: a typo used to run production in development mode with tokens logged. SMTP_HOST defaults to
the local Mailpit relay, so a missing value in production fails only per send job.

### `func (Config) IsProd`
"Not development", so an unknown environment fails closed. `IsLocalDev` gates logging tokens to stdout.

### `func (Config) ShouldSeedDev`, `IsLocalDB`
Dev fixtures create accounts with a published password: only development, and a remote DB only with
DEV_SEED_REMOTE_DB. An unparseable DATABASE_URL counts as remote.

### `func LoadMinioOnly`
For CLI tools that need the bundle store without the server's required variables (`Load` exits).

### `func getEnvImageProfiles`
Splits on the LAST colon because the image carries its own tag. Also used by `cmd/labagent`.
