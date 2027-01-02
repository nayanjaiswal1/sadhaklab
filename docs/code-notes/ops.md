# Scripts, CI, Docker, compose, Kubernetes, config and seed SQL

Reasons that the files themselves do not show. Variables: [ENV_VARS.md](../../ENV_VARS.md).

## Rules that hold in many files
- Read single values from `.env` files with `grep`, never `source`: an unquoted `&` in a URL backgrounds the line.
- Git Bash on Windows rewrites `/tmp/...` arguments into host paths, so SQL goes to `docker exec` over stdin, not `docker cp` + `-f`.
- Comments that tools read must stay: `# syntax=`, `# shellcheck`, `-- migrate-lint: allow-destructive <reason>`,
  lint-disable directives, and the `# vN` after a pinned action SHA (the readable version).
- The kit deploy key is always a BuildKit secret (`kit_deploy_key`), so it never lands in an image layer.
- `LABS_IMAGE_PROFILES` and course frontmatter use bare image names; only the pulled image gets the registry prefix.

## .claude/hooks/post-edit.sh
- Output must be one line of JSON (`additionalContext`): plain text from a background hook never reaches the agent.
- `job`: written to a temp name and renamed last, so a runner never reads a half-written job.
- Final loop: the queue is tested again after unlocking, because an edit queued just before the unlock has no other runner.
- Lint output: everything is shown when the linter failed without naming an edited file, so a broken linter is not silent.
- `pwd -W` gives the `C:/` form that matches the tool's Windows path.
- ponytail: `try_lock` - two waiters taking over the same dead lock can briefly overlap; use flock if Git Bash ships it.

## .dockerignore
- Ignores everything: `Dockerfile.caddy` copies nothing from the root context.

## .gitattributes
- `docs/index/**` is `linguist-generated`: left out of language statistics and collapsed in diffs.

## .gitignore
- `/content/`, `lab-images/`, `scripts/cheats` and `lab-blocks.generated.sql` are filled by `scripts/content-sync.sh` from a private repo.
- `/bundle-verify/`, `lab-cache-new/` and labsets hold graders: never commit or share them.
- `docker-compose.override.yml`: local port overrides for running the backend outside Docker.

## .gitguardian.yaml
Every ignored path holds fake secrets on purpose:
- `100-days-of-devops` day 87 (lesson and lab): planted leaks the student must find.
- `interview-prep-45` django-drf quiz: fake JWTs signed with a dummy secret.
- `lint_test.go`, `redact_test.go`: fake tokens that the secret lint and the redaction must catch.
- `white-hat-hacking` mindset, client-side and linux-privesc labs: planted credentials, fake app logins, a password in shell history.
- `blue-team-log-analysis`: fake credentials inside generated attack logs.

## .gitleaks.toml
- `stable_key:` is `<course>/<section>/<slug>`, a content id that the generic-api-key rule reads as a secret.
- `fast-kubernetes` config-secrets: dummy credentials in Secret lessons. `100-days` day 87: planted leaks.
- `white-hat-hacking` sql-injection and reporting: fake `sk_live_` keys the student extracts and reports.
- `lint_test.go`: fake AWS, GitHub and Slack tokens. `secrets_test.go`: dummy keys for rotation tests.
- `interview-prep-45` django-drf quiz: fake JWTs signed with a dummy secret.
- `Idempotency-Key`, `Sec-WebSocket-Key`: public example headers in lessons.
- `student:lab-student-pw`: the throwaway Gitea in the lab-ci image. `mindforge-e2e-secret`: the RustFS key of the CI-only e2e stack.
- `e2e.priority_bypass_*`: job names in `backend/internal/jobs/e2e_test.go`.
- `EMBED_API_KEY= ANTHROPIC_API_KEY`: two empty settings in `k8s/secrets.env.example` that are read as one.

## .trivyignore
- One CVE ID per line, each with why it is accepted and a review-by date.

## .github/accepted-cves/
- `postgres.yaml`: no fixed `postgres:16-alpine` is published. All but one CVE are in gosu, which only drops root at start and opens no connection.
- `redis.yaml`: no fixed `redis:7-alpine` is published. They are in busybox and OpenSSL QUIC, which the Redis server does not use.
- Rules for entries: docs/ops/release.md, "Nightly image scan".

## .github/actions/kit-access/action.yml
- Copied from `nayanjaiswal1/kit@c783446` (`.github/actions/access`): a public repo cannot use an action from a private one.
- GitHub's SSH host key is pinned so that the first connection cannot be intercepted.

## .github/workflows/ci.yml
- Repo variable `CI_RUNS_ON` (JSON, for example `["self-hosted","linux"]`) moves every job to self-hosted runners without a code change.
- `concurrency`: a newer push cancels a PR's older run; master runs are never cancelled, so each commit keeps its own result.
- `changes`: diffs the (merge) commit against its first parent. Editing this workflow runs everything.
- `changes` `deps`: only dependency or image inputs can bring a new CVE in a PR; nightly.yml re-scans unchanged code.
- Go cache: setup-go's own cache is keyed by go.sum alone and shared with other jobs, so it went stale or partial.
  This one is keyed by commit, and every run saves.
- Test Postgres and Redis: one of each for all test processes (testdb clones a database per test, redistest hands out
  logical databases). Per-run names and random ports keep a self-hosted runner safe.
- errcheck: only issues new against the base branch fail. Use a release binary built with a Go at least as new as go.mod's;
  raise its version together with the Go toolchain.
- `go test` runs as the live site's restricted database user, so row security applies (docs/core/tenant-row-security.md).
- `go test -count=1 ./internal/contentpipeline/drift`: it reads `content/`, outside the Go module, which the test cache does not track.
- `bun run build`: only a production build catches Next.js rules such as an error boundary without `"use client"`.
- `secrets` also runs on master pushes: master has no branch protection.
- `rm -rf /tmp/gitleaks*`: the action refuses to overwrite a leftover, which a persistent self-hosted runner keeps.
- `ci-ok` is the single required status check; path-filtered skips pass.
- `automerge` merges Dependabot security PRs only after every check passed on that exact commit.

## .github/workflows/deploy.yml
- Only builds and pushes images. The ideapad pulls releases itself (`deploy/host/mindforge-deploy-poll.timer`), so nothing is reachable from outside.
- `cancel-in-progress: false`: never kill a deploy in the middle of a helm upgrade.

## .github/workflows/e2e.yml
- `stack` needs a hosted runner: the self-hosted box (1 GB) cannot hold Postgres, Redis, storage, backend and a Next.js build.
- Only lab-free bundles are published, because their verify needs no lab images.
- Turnstile uses Cloudflare's always-pass test keys, which the backend accepts only with `ENV=development`.
- App database user: the service container's user is a superuser, which skips row security, so the app gets an ordinary owner.
- k6 load smoke runs before the browser tests, so its thresholds measure the API and not a busy runner. Its lab is a code lab
  that starts without a sandbox, so no cluster is needed.

## .github/workflows/mutation.yml
- Report only, no threshold: surviving mutants are triaged by hand from the artifact.
- `--workers 1`: each mutant's test run starts its own Postgres and Redis containers.

## .github/workflows/nightly.yml
- `recent-commits`: a night without new commits is skipped; manual runs and Mondays always go ahead. An empty commit list is `[]`.
- `security-scan` runs every night even so, because CVE databases change daily. `pull: true` stops the layer cache hiding a patched base image.
- `deployed-images` leaves out MinIO (the live site no longer runs it) and Piston (our own build, scanned in `security-scan`).
  A missing image fails its scan on purpose.

## .github/workflows/pr-title.yml
- PRs are squash-merged, so the title becomes the commit that release-please reads: it must be a Conventional Commit.

## .github/workflows/prune-images.yml
- `GITHUB_TOKEN` can delete versions only while this repo has the Admin role in each package's settings. A manual run only lists unless `apply` is ticked.

## .github/workflows/release.yml
- Needs a PAT or app token: the default `GITHUB_TOKEN` never triggers workflows, so CI would not run on the release PR.
- A release created with the default token fires no `release` event either, so the image build is started with `workflow_dispatch`.

## .shiplog/preview.yml
- No image: the runner's default toolchain image has Go, Bun, Node, git and psql.
- `BUN_INSTALL_CACHE_DIR` sits beside node_modules so packages are hard-linked, not stored twice.
- The stub `lab-blocks.generated.sql` is there because the backend embeds that file, which lives in the private content repo.
- The `go build` in prepare fills the cache, since a cold build outlasts `ready_timeout`. Its `GOFLAGS` must match the backend's (no debug info halves the cache).
- `private_repos`: bun fetches kit over SSH; shiplog's GitHub App gives prepare a short-lived read-only token instead.
- `migrate` sets unrelated variables because it loads the whole config, though it only uses the database.

## Env examples (.env.example, .env.prod.example, backend/.env.example, frontend/.env.example)
- `LABPROXY_PREVIEW_DOMAIN` must be a subdomain of `DOMAIN`, so SameSite=Lax holds for the preview redirect. Its wildcard
  certificate needs DNS-01 (`CADDY_DNS_PROVIDER`, `CADDY_DNS_API_TOKEN`). Dev compose hardcodes `localhost` and needs none of these.
- `TRUSTED_CLIENT_IP_HEADER`: set it only while ports 80 and 443 are closed to all but the tunnel, or a client could choose its own address.
- `LAB_TOKEN_SECRET` must differ from `JWT_SECRET`. `LABPROXY_DB_URL` uses the least-privilege `labproxy` role, never the app user.
- `MINIO_ACCESS_KEY`/`MINIO_SECRET_KEY` match the root user and password in compose; `MINIO_PUBLIC_ENDPOINT` must match `DOMAIN` in production.
- `DIGEST_UNSUBSCRIBE_SECRET`: keep it stable, it signs links in emails already sent. Set all three `VAPID_*` or none.
- `CAPTCHA_BYPASS_SECRET` must be equal in backend and frontend; in development one empty Turnstile key turns CAPTCHA off.
- Production refuses the Turnstile test keys (`1x00...`, `2x00...`, `3x00...`), which pass every request.
- `SIGNUP_MODE` is only the initial value; the choice saved at `/platform/access-requests` wins.
- `VIDEO_MAX_UPLOAD_MB`: keep it below any proxy body limit (Cloudflare Free and Pro: 100 MB).
- `LABPROXY_IDE_PATH_MODE=true`: only for dev boxes without wildcard preview DNS; it serves the IDE on the app origin.
- `LABS_STORAGE_QUOTA_ENABLED=false` in local dev: Docker Desktop cannot enforce disk quotas.
- `MINIO_ENDPOINT` and `MINIO_PUBLIC_ENDPOINT` are `127.0.0.1:19000` under `make dev-k3s`.
- `DEV_SEED_REMOTE_DB=true` loads dev fixtures into a non-local database; ignored unless `ENV=development`.
- `RETENTION_*_DAYS`: purge windows for DPDP s.8(7); 0 disables that class.

## e2e/.env.example
- Leave `E2E_ALLOW_WRITES` unset against production: `@writes` tests change data.
- A role without credentials is skipped, not failed. `E2E_STAFF_TOTP_SECRET` is the base32 authenticator secret (staff need 2FA).
- `E2E_SCRATCH_COURSE`: the enrol test unenrols and re-enrols it, which resets its progress.

## k8s/secrets.env.example
- `scripts/deploy-k8s.sh` refuses a secrets file that lacks a key listed here (unless it is optional, generated or already live), so
  optional personal keys must not be added as plain lines. They are `SIGNUP_ALLOWED_EMAILS`, `EMAIL_FROM`, `DEV_EMAIL_ALLOWLIST` and `ALERT_EMAIL` (read by `scripts/ci-notify.sh`).
- Do not add `TURNSTILE_SITE_KEY`: the Secret is applied after the ConfigMap and would override the real site key.
- `MINIO_ACCESS_KEY` starts as the root key; `scripts/move-object-store.sh <env> app-key` replaces it with one limited to the app's buckets.
- `METRICS_TOKEN` is generated by `deploy-k8s.sh` when it is absent.

## Caddyfile, Caddyfile.dev
- `tls`: DNS-01, because behind a Cloudflare Tunnel nothing reaches :80 and HTTP-01 cannot prove a wildcard name.
- `/api/auth/*` body cap mirrors the backend's `AUTH_MAX_BODY_BYTES` (16 KiB).
- `/lab-ws` is stripped because labproxy only serves `/ws`, `/health` and `/preview/*`.
- `handle_errors`: Caddy's default 502 body is empty, which leaves the IDE and App iframes blank.
- `@storage`: proxy the bucket path unmodified, because presigned signatures cover it. Uploads are user-controlled: never render them on the app origin.
- Preview block: no path stripping, labproxy reads port and session from the Host header.
- Dev `*.localhost` resolves to loopback without DNS and counts as a secure context, so the `__Host-` preview cookie works over HTTP.

## Dockerfile.caddy
- Custom build because stock `caddy:2-alpine` has no DNS-01 module. `CADDY_DNS_PROVIDER` is a build argument: changing it needs a rebuild, not a redeploy.

## Makefile
- `seed-courses`: `MF_BLOCKS_VERIFIED=1` attests that the commit's lab blocks passed `coursegen blocks verify`; unset it to refuse bundles with recipe or code labs.

## prometheus.yml
- The token file holds the backend's `METRICS_TOKEN`; `docker-compose.prod.yml` mounts it.

## backend/.air.toml
- `poll = true`: Docker Desktop bind mounts do not reliably forward inotify events, so saves are missed without it.
- `include_ext` has `sql` because migrations and fixtures are `go:embed`-ed.

## backend/.deadcode-ignore
- `service_test.go` `repoAdapter|cacheAdapter`: test doubles; the authz interfaces require methods that these tests never call.
- `noop.go` `Noop(Private)?Client`: satisfy the storage interfaces when object storage is not configured.
- `errStorageUnavailable.Error`: required by the error interface, reached only through `errors.Is`/`errors.As`.

## backend/Dockerfile, Dockerfile.labagent, Dockerfile.labproxy, frontend/Dockerfile
- Go modules sit in a layer, not a cache mount: CI's `type=gha` cache stores layers but never mount contents. The build cache is a mount on purpose.
- `apk upgrade` of OpenSSL and busybox: the pinned base image lags Alpine's fixes, and the image scan fails on fixable HIGH CVEs (CVE-2026-124709).
- Backend packages: `docker-cli` because the server shells out to `docker` (`internal/labs/container.go`), `poppler-utils` for
  `pdftotext` (`internal/captures/extract.go`).
- `coursegen` and `mf` ship in the image so labset import and `mf drift --db` can run with the pod's own credentials.
- Unprivileged `USER`: the docker CLI reaches the daemon through `DOCKER_HOST` or an added socket group, so root is not needed.
- Frontend: Bun installs, Node builds and runs. `NEXT_PUBLIC_*` are inlined at build time, so pass them as build args; runtime env has no effect.
- Frontend `next-cache` mount and the single build retry: `next/font/google` downloads fonts during the build and one timeout
  failed a whole deploy; fonts already fetched stay in the mount.
- Frontend `COPY --chown` instead of `chown -R`, which duplicates the tree in a layer. Next writes its prerender cache under `.next`, so the server user must own it.

## backend/db/fixtures/course-post-seed.sql
- Run it after `mf publish`; `SeedDev` does not load it. `c.source <> 'bundle'`: a bundle course owns its translations (its `i18n/` folder).
- `disable_code_run` for engineering-playbook: samples import FastAPI and PyJWT, which the lesson runner cannot run. Not gated
  on source, because a bundle does not carry this flag.

## backend/db/fixtures/dev_seed.sql
- Development only; safe to run again. Every dev user's password is the one passed to `crypt()`.
- `org_settings.labs.allowed_images`: a `nested-docker` image is never a platform default, so it must be listed here. The list is
  all-or-nothing: once non-empty it must name every image the dev courses use. An existing list wins over the seed.
- Practice items go questions -> question_versions -> assessment_questions -> attempt_answers, as `practice.Repo.InsertItems` writes them.
- Roadmaps expand only when they do not exist yet, so a new seed run never resets progress.
- owner@mindforge.dev gets every role. Existing org owners are left alone: the `enforce_last_owner` trigger blocks demoting the last one.
- The delete from `user_permission_overrides` is deliberate: the revision digest is for that account only, so stray grants must not survive a reseed.
- Preview features are granted through the `dev` feature group here because migrations run before the account exists.
- Role accounts `owner+<role>@mindforge.dev` hold exactly one RBAC role. `org_members.role` has no viewer or member, so both map to `learner`.
- A user without a `user_roles` row has no permissions and sees an empty dashboard.
- GitLab assignment stays `draft`: forks, subgroups and memberships only exist after a real publish. Connect an org installation
  and set `template_project_path` to a real repo first.

## backend/db/fixtures/leetcode-150-roadmap.sql, system-design-roadmaps.sql
- Rows are upserted by fixed id, so user progress on items is never orphaned. Keep the ids.
- In the LeetCode plan `topic_key` is the problem slug (the overlap key) and the day lives in `metadata`.

## backend/db/fixtures/platform-author.sql
- Production-safe owner of first-party courses: no password, so nobody can sign in as it. Not embedded in the server;
  `scripts/db-seed-courses.sh` loads it before the course fixtures.

## deploy/host/install.sh
- Backup and drill run from an installed copy in `/usr/local/lib/mindforge`, so moving or cleaning a checkout cannot stop them.
- k3s restarts only when its config changed; pods keep running because the unit uses `KillMode=process`.
- The host's own `configs:` block in `registries.yaml` holds credentials: it is kept and must never be committed.

## deploy/host/k3s/
- `10-kubelet-gc.yaml`: image GC from 75% down to 60% so images go before pods do; soft eviction at 85% gives pods 5 minutes;
  the disk-pressure taint comes only at the hard line, 92%.
- `registries-mirrors.yaml`: containerd tries the local registry first and falls back to the public one.

## deploy/host/mindforge-deploy-poll.sh
- Outbound HTTPS only: no SSH, tunnel, runner or deploy key. It waits until the `deploy` workflow succeeded for that commit.
- `check-images.sh` runs before the deploy, so unpullable images skip the tick without a backup or any change.
- `content-release.sh` is a separate step; its failure never undoes the deploy.

## deploy/host/mindforge-docker-prune.sh
- Never add `image prune -a`: it removes lab images, and the next build verifies their labs again.
- `docker volume prune` without `-a` touches only anonymous volumes; named ones hold data. `--if-above PCT` acts only when `/` is fuller than that.

## deploy/host/mindforge-sync-registry.sh
- Mirrors every running image because a garbage-collected image may have no public registry any more (MinIO).
- It goes through docker: containerd holds only this platform's blobs, so `ctr push` of a multi-arch index fails. Indexes with
  attestation manifests cannot be exported and are pulled from upstream.
- Digest-pinned refs are mirrored by `scripts/ensure-infra-images.sh` instead.

## docker-compose.dev.yml
- `mindforge-labs` is external: lab containers outlive a compose cycle. Create both networks once with `docker network create`.
- `mindforge-labs-dind` is separate so a nested-Docker container (SYS_ADMIN) is never L2-adjacent to other students' containers
  and its iptables rules cannot collide with the platform bridge.
- The storage service is RustFS but keeps the name `minio`, which Caddyfile.dev and `MINIO_ENDPOINT` use.
- No service but Caddy publishes a port; reach the others with `docker compose exec` or a temporary forward.
- Piston healthcheck uses `node`: the image has neither wget nor curl.
- labproxy must use the backend's database: it checks sessions that the backend wrote.
- The frontend container is a production build. Run `bun run dev` on the host for frontend work.

## docker-compose.ideapad.yml
- Layered on the dev file: `docker compose -f docker-compose.dev.yml -f docker-compose.ideapad.yml up -d <services>`.
  Memory is capped so that it cannot starve k3s on the same host.

## docker-compose.labhost.yml
- Runs on a dedicated machine, never on the host with Postgres, Redis and storage: this one owns `/var/run/docker.sock`.
- One-time setup: `/var/lib/docker` on XFS with `pquota` (startup fails otherwise); `default-address-pools` base `172.28.0.0/14` size 24;
  `LAB_POOL=172.28.0.0/14 scripts/labhost-egress.sh`; networks `mindforge-labs` (172.28.0.0/24) and `mindforge-labs-dind` (172.28.1.0/24);
  `./agent-certs/{server.pem,server.key,client-ca.pem}` and `.env.labhost`.
- Start: `docker compose -f docker-compose.labhost.yml --env-file .env.labhost up -d`.
- Bind ports to the private interface only. `group_add` is the socket's gid (`stat -c %g /var/run/docker.sock`).
- labproxy must live here: it dials lab containers by hostname on bridges the app host cannot route to.

## docker-compose.prod.yml
- `mindforge_piston`: backend and Piston only, so an escape from Piston has no L3 path to Postgres, Redis or storage.
- Piston stays `privileged`: its isolate sandbox needs cgroup, namespace and mount rights (docs/core/infrastructure.md).
- The backend never gets a Docker socket; it calls the lab agent over mTLS with the certificates in `./labs-agent-certs`.
- Do not publish 8080: clients could bypass Caddy's TLS. Reach Prometheus and Grafana through an SSH tunnel.
- cloudflared: ingress rules live in the Zero Trust dashboard: `$DOMAIN` and `*.$LABPROXY_PREVIEW_DOMAIN` to `https://caddy:443`,
  "No TLS Verify" off, Origin Server Name `$DOMAIN`.

## k8s/chart/mindforge/templates/backend.yaml
- The Role covers only the labs namespace: create, inspect, delete and exec lab Pods.
- `tmp` volume: the only path the backend writes (exports, lab sets, large uploads).
- `migrate` init container: migrations are idempotent and advisory-locked, so replicas serialize. A failed one keeps the pod
  unready while old pods serve, and `helm --atomic` rolls back.
- Migrate `DATABASE_URL` comes from `MIGRATE_DATABASE_URL` (the schema owner) when the app role cannot change the schema.
- `BACKEND_URL` is overridden here because OAuth redirects and the MCP URL must be reachable by browsers; the ConfigMap's value is cluster-internal.

## k8s/chart/mindforge/templates/certificate-preview.yaml
- Needs a ClusterIssuer `letsencrypt-dns01`, which the chart does not install: HTTP-01 cannot prove a wildcard name.
  Kubernetes ignores the Caddy-only `CADDY_DNS_*` variables.

## k8s/chart/mindforge/templates/datastore-tls.yaml
- Certificates last ten years on purpose: neither server reloads a renewed one without a restart. Clients trust the CA through `SSL_CERT_DIR`.

## k8s/chart/mindforge/templates/frontend.yaml
- `PORT` is set explicitly because `envFrom` brings the backend's `PORT=8080`, which Next.js would listen on.
- Probes use `/healthz`, which calls no backend, unlike `/`.

## k8s/chart/mindforge/templates/gateway.yaml
- Gateway API because ingress-nginx was retired on 2026-03-31. Cluster prerequisites not installed here: Gateway API CRDs, an
  implementation, and cert-manager with `config.gatewayAPI.enabled=true`.
- The `http` listener stays open for the ACME HTTP-01 challenge and the HTTPS redirect. `public` has no TLS: Cloudflare ends it.
- `preview-https`: some cert-manager versions also issue a certificate for it from the Gateway annotation. Exclude it there, so
  only certificate-preview.yaml owns `mindforge-preview-tls`.

## k8s/chart/mindforge/templates/hardening.yaml
- Policies add up, so the data stores are left out of the broad allow rules: only their own narrower policies open them.

## k8s/chart/mindforge/templates/httproute.yaml
- No body cap at the edge: Gateway API has no portable field. The backend's `AUTH_MAX_BODY_BYTES` is the real limit.
- The storage path must match `MINIO_BUCKET`. Videos are in `<bucket>-videos`, private and reached only with signed URLs.
- The frontend timeout turns a render stuck in the single Node process into a fast 504. Do not add it to `/api`, `/oauth`, `/mcp`
  or `/.well-known`: they carry long SSE responses.
- Preview hostnames must match gateway.yaml's `preview-https` and certificate-preview.yaml's `dnsNames`.

## k8s/chart/mindforge/templates/labproxy.yaml
- No ServiceAccount: it only dials lab Pods by IP. Secret keys are listed one by one because `mindforge-secrets` also holds
  `JWT_SECRET` and the app's database credentials, which labproxy must never see.
- `runAsUser: 10001` also lets older images without a numeric `USER` start.

## k8s/chart/mindforge/templates/labs-prepull.yaml
- Images used by these Pods are never garbage-collected: list only what the node's disk can hold.
- Lab tags are rebuilt in place, so `scripts/push-lab-images.sh` restarts this DaemonSet after a push.
- `workingDir: /` because uid 65534 cannot enter `/home/labuser` (mode 0750). Each image needs `sh`.

## k8s/chart/mindforge/templates/namespaces.yaml
- Labs namespace enforces PSA `baseline`, not `restricted`: nested Docker runs as root inside a sysbox user namespace.
  Audit and warn stay on `restricted`.
- Piston's namespace has no RBAC that could create workloads, because it may be privileged.

## k8s/chart/mindforge/templates/networkpolicy-labs.yaml
- Lab egress is default-deny plus kube-dns. `mindforge.io/egress=internet` opens web ports to public addresses only, never
  private, CGNAT (100.64.0.0/10, Tailscale) or link-local ranges. Port 80 is for signed apt packages.
- The LimitRange gives a disk limit to Pods that set none: the node's disk is shared with production.

## k8s/chart/mindforge/templates/networkpolicy-mindforge.yaml
- The storage rule names both engines, so it holds before, during and after a move. The Gateway is let in because browsers use presigned URLs.
- Backend egress blocks only link-local (cloud metadata). A full default-deny would need a list of every external provider per deployment.

## k8s/chart/mindforge/templates/piston.yaml
- Startup command: a privileged pod shares the host cgroup tree, so `/sys/fs/cgroup/isolate` survives a restart and the entrypoint's
  `mkdir` fails. `cgroup.kill` ends leftover processes, then the cgroups are removed children first.
- `allowPrivilegeEscalation: true`: the API starts the setuid-root isolate binary. Under sysbox that root is unprivileged on the host.
- The memory env limit exists because a privileged Piston runs student code outside the Pod's cgroup, where Pod limits do not count.
- `PISTON_RUN_TIMEOUT` 8000: Java compiles inside the run step and needs over 2 s of CPU; Piston's 3 s kills it on a busy node.
- `runtime-installer` retries each minute because Piston crashes when a package download fails.
- Clusters that forbid privileged Pods and lack sysbox: `piston.enabled=false` and an external `config.PISTON_URL`.

## k8s/chart/mindforge/templates/postgres.yaml
- An init container copies the TLS key: Postgres refuses a key others can read, and an `fsGroup` would change the data directory's mode, which it also refuses.
- Probes use `sh -c`, because Kubernetes does not expand `$(VAR)` in probe commands.

## k8s/chart/mindforge/templates/redis.yaml
- `Recreate`: the RWO volume cannot attach to two pods. No `command`: the image's entrypoint chowns `/data` and drops to the redis user.

## k8s/chart/mindforge/templates/runtimeclass-sysbox.yaml
- `scheduling.nodeSelector` is a safety rule: sysbox Pods can only land on a node labelled `mindforge.io/sysbox=true`.
- The toleration is for the production taint `mindforge.io/sysbox-only=true:NoSchedule`, which keeps student Docker workloads off
  a kernel shared with anything else. Without that taint it does nothing.

## k8s/chart/mindforge/templates/rustfs.yaml, minio.yaml
- The extra Service with a fixed name is for `scripts/move-object-store.sh`; the app always uses Service `minio`, which `objectStore.engine` points at a store.
- `enableServiceLinks: false`: RustFS also reads `MINIO_*` names, which service links would inject.

## k8s/chart/mindforge/values.yaml
- `datastoreTLS`: turn TLS on first, move the URLs in the Secret, then set `plaintext` to false. All at once leaves a rolled-back release unable to connect.
- `networkPolicy` is off by default: first check that cloudflared runs in an allowed namespace or is in `extraIngressNamespaces`.
- `autoscaling` ignores `replicas.backend`; `maxReplicas` x `pool_max_conns` must fit Postgres (docs/ops/database-scaling.md).
- `podDisruptionBudget` is rendered only with 2+ replicas, so a single-replica node can still drain.
- `secret.checksum`: pass the secrets file's sha256 on deploy so pods restart when it changes.
- `minio.enabled: false` stops the pod but keeps its volume claim `data-minio-0`.
- `piston.sandbox`: try `sysbox` on staging before the live site. `piston.languages` are package names (`node` gives javascript);
  keep in step with `pistonLabLanguages` in `backend/internal/labs/piston.go`.
- URLs, storage endpoint and preview domain are computed in `templates/configmap.yaml`; set them in `config` only to override.

## k8s/chart/mindforge/values-dev.yaml, values-ideapad.yaml
- `gateway.httpPort: 8000`: Traefik's Gateway provider needs the listener port to equal its entryPoint port.
- Ideapad images come from the local registry. The RustFS tag is the first 12 hex of the digest in values.yaml. Raise the number
  in the Piston tag after a change in `k8s/images/piston`, so that the next deploy builds it.
- MinIO is off since the move to RustFS; `true` brings its data back.
- `prepullImages`: this disk sits above the 75% GC line, so idle lab images went within minutes and the next start took 97 s (#594).
  These three cost about 3.6 GB that GC cannot free.
- `CAPTCHA_DISABLED=true` is refused when `ENV=production`, so CAPTCHA cannot be turned off here.
- `TRUSTED_CLIENT_IP_HEADER`, `TRUSTED_COUNTRY_HEADER`: believed only from `TRUSTED_PROXY_CIDRS`. Without the first, rate limits see the tunnel pod's IP.
- `VIDEO_MAX_UPLOAD_MB: 95`: Cloudflare refuses bodies over 100 MB.
- `LABS_IMAGE_PROFILES` `cpu-burst`: lab-debug and lab-k8s boot servers before the lab opens, so they may use 2 cores.
- `LABS_SESSION_CPU_REQUEST_PCT: 12`: 4 cores, so a 2-CPU lab reserves about 250m; memory stays fully reserved.
- `LABS_WARM_POOL_GLOBAL_MAX: 2`: the default 20 could reserve 10 GB of this 11.7 GB node.
- `LABS_SESSION_UNSCHEDULABLE_GRACE: 15s`: no autoscaler, so a full node should fail at once and not wait 3 minutes.

## k8s/chart/mindforge/values-prod.yaml
- Keep the origin reachable only through Cloudflare, or a client could forge `CF-Connecting-IP`.

## k8s/chart/mindforge/values-stage.yaml
- Own namespaces, so staging can share a cluster with production. The sysbox RuntimeClass is cluster-scoped and owned by one
  release: set it to true only on a cluster without production.
- `cpuRequestPercent: 30`: staging reserves little and the live site wins when CPU is short.

## k8s/images/minio/Dockerfile
- Built from source because MinIO stopped publishing images. `RELEASE` must match `minio.image` in values.yaml.

## k8s/images/piston/Dockerfile
- Upstream's newest image is Debian 10 with Node 15, both without security updates; the API and Isolate commit are upstream's own.
  After any change run `scripts/piston-check.py` on staging.
- Old `libffi` and `libssl` are copied because the packaged Python 3.12 loads them; only code in the networkless jail uses them.
- `gcc` serves cgo, `rename` the TypeScript package's compile script.

## k8s/local-cluster-setup/
- `mindforge-local-registry.service` runs `docker run` in the foreground so systemd also recreates the container after a `docker rm`,
  which `--restart=always` does not survive.
- `selfsigned-issuer.yaml` is named `letsencrypt-prod` to match the Gateway annotation, so the chart needs no change locally.
- `traefik-gateway-helmchartconfig.yaml` must be placed in `/var/lib/rancher/k3s/server/manifests/` on the node, not applied with kubectl.
- `monitoring/kps-values.yaml`: no CPU limits, so monitoring is never throttled. The Grafana password is in Secret `kps-grafana`. Alertmanager is off until `ALERTMANAGER=1`.
- `monitoring/pod-monitors.yaml`: the backend monitor is in the app namespace because its token is read from a Secret beside it;
  without `METRICS_TOKEN` the backend is not scraped.
- ponytail: `monitoring/loki-values.yaml` - one replica, local disk, 7-day retention; move to object storage if logs outgrow the PVC.

## scripts/backup-db.sh
- Runs before every rollout. A safety net on the same machine, not disaster recovery (docs/ops/rebuild-from-scratch.md).
- Restore with `scripts/restore-k8s.sh`. The dump has no `--clean`, so it only loads into an empty database; the restore
  script uses a new one, which also keeps every older dump usable.
- Compressed inside the pod and tried three times: `kubectl exec` streams are often reset. A gzip that ends in pg_dump's
  completion line counts as whole even when the exec reported an error.
- The first deploy has no `backup_runs` table yet: the dump counts, only the record is skipped.

## scripts/backup-prod.sh
- ponytail: Postgres is a full dump each run, not WAL-incremental; move to pgBackRest if the database grows large.
- The erasure ledger is taken before the dump, so every id in it is already erased inside the dump.
- Artifacts are encrypted to `BACKUP_AGE_RECIPIENT`; the private key stays off this host. `BACKUP_OFFSITE_DEST` is an rsync target.
- Prune only whole superseded chains: incrementals restore only on top of their full backup.

## scripts/bootstrap-k3s-local.sh
- PATH check first: a broken `export PATH` in `~/.bashrc` drops `/bin` and makes every later error misleading.
- `push-lab-images.sh --bootstrap` never overwrites lab images already served.

## scripts/build-k3s-local-images.sh
- `IMAGE_REGISTRY` pushes, `BUILD_ONLY=1` stops after the build, otherwise it imports into k3s containerd, which cannot see docker's store.
  Argument: `backend`, `frontend` or `all`. `REUSE_IMAGES=1` keeps an image built from the same source.
- The OCI `source` label links the ghcr package to this repo, which `GITHUB_TOKEN` needs to manage it.
- The build cgroup name has no dash: systemd nests `a-b.slice` in `a.slice`, while BuildKit would create a separate normal-priority slice.

## scripts/check-deploy-config.sh
- Bans kustomize because it would fight the Helm release.
- Bans `new URL(x, req.url)`: behind the proxy that is the container's `0.0.0.0:3000`, which strands the browser.

## scripts/check-images.sh
- The ghcr credential goes to curl over stdin: on a command line sudo, journald or ps would record it. Tag `running` means the commit the public site reports.

## scripts/checker-id.sh
- A hash of the lab verifier's sources, used in verify cache keys, so a changed checker never reuses an old pass.
  It forces the Linux file set and LF line endings so that every machine gets the same id.

## scripts/ci-bundle-verify.sh
- Every course runs even after one fails. `VERIFIED_IMAGES_FILE` is written only when all passed; `push-lab-images.sh` pushes exactly those ids.

## scripts/ci-lab-artifacts.sh
- `lab-cache-new/` holds graders: never share it; `lab-reports/` is safe. The ghcr package `mindforge-lab-cache` must stay private.
- It never builds the lab image: recipes are verified only on the image the host serves (`LAB_DEBUG_LAYERS` from `ci-lab-runtime.sh`).
- All live cache entries are copied, not only new ones: entries of an earlier failed build are hits here but may be missing on the importing machine.

## scripts/ci-lab-runtime.sh
- No argument: run it before verifying labs; it prints `layers=`, `bundles_stale=` and `labs_missing=`.
  `recorded`: run it before a deploy; it fails unless every recorded image can still be pushed.

## scripts/ci-notify.sh
- Never fails the build: a missing setting only logs and exits 0. Port 465 means implicit TLS, otherwise STARTTLS is required.

## scripts/cleanup-dead-branches.sh
- A branch is dead only when a merged PR's head commit equals its tip, so commits made after the merge are never lost.
  `git branch --merged` misses squash merges. Dry run by default; `--apply` deletes, `--remote` also deletes on origin.

## scripts/content-publish.sh
- Env: `TARGET=docker|k8s`, `VERIFY_DIR` (unset: verify now), `SERVED_IMAGES`, `DRY_RUN=1`.
- `BLOCKS_VERIFIED=1` is an attestation: set it only after `import-lab-artifacts.sh --assemble-only` passed.
- `BACKFILL_LEGACY=1` moves legacy courses to a bundle release, where the bundle wins: for the one-time cutover only.

## scripts/content-release.sh
- Off unless `$STATE_DIR/content-publish.enabled` exists. It publishes only when `/api/version` reports this checkout's version, after a dry run.

## scripts/content-sync.sh
- Paths are replaced wholesale: edits made here are lost, so edit in lms-content. Keep `paths` in step with `.gitignore`.
- `LMS_CONTENT_REF`: point a PR here at the matching content branch. `LMS_CONTENT_LOCAL`: copy from a local working tree.

## scripts/cpu-per-request.sh
- Defaults stay inside the public rate limit (120 a minute). It calls Services directly, so Cloudflare and Traefik are not
  measured, and other traffic counts too. Run with sudo on the node; `COOKIE` adds the signed-in page.

## scripts/cpu-room.sh
- Run before a deploy: on a full node the new app pods take the room Postgres needs to restart, and it stays down.

## scripts/db-bulk-fill.sh, scripts/db-bulk/
- Throwaway databases only: `generate.sql` drops CHECK constraints. `PSQL` is the command that reaches the server.
  The source database must have no open connections.
- `special.sql` covers tables the generic generator cannot fill (deferrable keys, JSON shapes, fixed-length codes).

## scripts/db-migrate.sh, db-erd.sh
- `DB_CONTAINER` and `DB_ENV_FILE` let `restore-prod.sh` reuse the migrator on production. `ERD_DATABASE_URL` points the diagram at a scratch database.

## scripts/db-seed-courses.sh
- A failed publish stops before the fixtures that need the courses. The k8s path copies SQL into the pod, because a pipe over
  `kubectl exec -i` hangs when psql exits early.

## scripts/deploy-by-hand.sh
- Run on the ideapad from a clean checkout, with `k8s/secrets.ideapad.env` and synced content. A failed helm upgrade rolls back by itself; a
  failed smoke test does not. `SKIP_STAGING=1` only for an urgent fix or a full machine.

## scripts/deploy-ideapad.sh
- Image preflight runs before anything is replaced, so its failure needs no rollback. A monitoring failure never undoes the deploy and is retried next time.

## scripts/deploy-k8s.sh
- Keys missing from the secrets file keep the value live in the cluster instead of being dropped.
- `--atomic` is not used on a first install: it would uninstall the release and delete the new PVCs.
- The Secret is applied before helm, because pods read it as they start. `ensure_local_images` runs right before helm, so image GC has no time to run again.
- `LOCAL_IMAGES=1` ignores the values file's registry. Staging never uses production's namespace or release.

## scripts/deploy-remote-k3s.sh
- Give the target's mDNS name, not an IP: a new DHCP lease breaks an IP target.
- Images build here and are shipped over SSH: the target's wifi could not sustain remote builds. Docker must build linux/amd64.
- Lab images are imported as `localhost:5000/...`, the name the backend asks for, so no registry has to be reachable.
- `ssh_target` retries only on exit 255, ssh's own connection failure.
- `--force-clear-docker`: sysbox-ce's installer refuses to run while any container exists. Without the flag the script lists them and stops.
- Change `SYSBOX_VERSION` and both digests together. The MinIO tag can vanish upstream, so the target's own copy is retagged as a fallback.

## scripts/dev-k3s.sh
- File variables are unset first, because godotenv never overrides the environment. `KUBECONFIG` is set after that: `backend/.env` defines it too.
- labproxy runs natively against the dev database, since it must see the backend's lab sessions.
- Air restarts only on file changes, so it starts after Postgres answers. Forwards run in a loop because they exit when a pod restarts.
- Tailnet only, never `tailscale funnel`.

## scripts/dev-tunnel.sh
- Testing only, never started by `make dev`. Each run has a new URL, and WebAuthn, CORS and OAuth derive from it, so the script writes both env files and restarts both apps.
- The compose file name must stay relative: Git Bash mangles an absolute path even with `MSYS_NO_PATHCONV`.

## scripts/disk-guard.sh
- Above 85% the kubelet taints the node, which failed a deploy. The build cache is capped, not emptied: evicted lab layers rebuild under new ids and their labs are verified again.

## scripts/e2e-dev-lab.sh
- Lesson titles are "Day N: ...", so a colon is added to keep "Day 1" from matching "Day 11".

## scripts/ensure-go.sh
- Prints only the bin directory on stdout: `export PATH="$(bash scripts/ensure-go.sh):$PATH"`.
- `installed` checks for `compile`, which is unpacked last; `bin/go` also exists in a half-written tree. The install is locked
  because parallel callers would delete a toolchain in use.

## scripts/ensure-infra-images.sh
- RustFS is pulled anonymously: a stale registry login makes a public pull fail. The refs in values-ideapad.yaml must point at `${REGISTRY}/mindforge/...`.

## scripts/fix-mcp-auth.ps1
- Clears two causes of broken MCP sign-in: an orphaned `mcp-remote` holding the callback port, and a `~/.mcp-auth` cache with a
  client_id the backend no longer knows. It restarts the backend first, because Air can lose its file watch and keep serving an old binary.

## scripts/harden-datastores.sh
- Nothing changes until the next deploy. Run `tls` only when a release with `datastoreTLS.enabled=true` is already live.
- Passwords go over stdin, not arguments. Temp file names must match `.gitignore`'s `k8s/secrets.*.env`.

## scripts/ideapad-dev-services.sh, start-dev-ideapad.ps1
- labproxy must sit on the cluster network and read the dev database, so it cannot be the production one. Redis is a throwaway,
  because the cluster's is shared with the live site.
- The box's values win over `backend/.env`, so a stale line cannot point a run at the production database.
- The script is redirected to ssh by cmd: PowerShell 5.1 would add a BOM. `PORT` is reset before the frontend starts, since Next reads it too.
- `TURNSTILE_SECRET_KEY` is emptied because the site key is tied to the production domain.
- Setup: key-based `ssh ideapad`, and a kubeconfig for the `mindforge-backend` service account (30-day token, `kubectl create token`).

## scripts/import-lab-artifacts.sh
- The labset holds graders, fixes and cheat overlays: it is streamed over stdin and never written anywhere public.
- The runtime id is read from this environment's lab image, so a labset verified on another grader is refused.
- `--assemble-only` is the gate before a deploy and must not prune the served image's cache entries. `--partial` is for authoring one recipe, never for a deploy.
- A full import also stores the labset in the private bucket for other databases; a partial one never does.

## scripts/kit-env.sh
- Source it before go, bun or docker fetch kit; pass `"${KIT_DOCKER_SECRET[@]}"` to `docker build`. Without a key file git uses your own login.

## scripts/lab-start-report.sh
- Argument: days (30). Loki keeps about 7 days, so the time per step covers less than the database part.

## scripts/labhost-egress.sh
- Run again after every Docker restart: dockerd recreates `DOCKER-USER`. `LAB_POOL` must equal the base of `default-address-pools`.
- Traffic from lab bridges to the host itself is INPUT, not FORWARD, so it has its own chain. Same-bridge traffic (labproxy to its container) passes.

## scripts/lib-alert.sh
- Use after sourcing `.env.prod`: `trap 'alert_on_failure "<script>"' ERR`. Without `BACKUP_ALERT_WEBHOOK` a failure only exits non-zero.

## scripts/lib-backup.sh, lib-backup-k8s.sh
- Record details go in as psql variables over stdin, because `psql -c` does not expand `:'var'`; the text cannot break the statement.
  `backup_runs` feeds /platform, the backup metric and the ops.health alerts.

## scripts/lib-lab-images.sh
- The one list of lab images: add a new one only here. Images that copy from `lab-images/shared/` need the wider context.
- Keep `LAB_IMAGE_STATE_DIR` outside the caches `prune-host.sh` cleans. Deleting it forces rebuilds, new ids and a new verification.
- `lab_image_served_id`: a registry that cannot be read is an error, never "nothing served".
- The record covers one lab-images tree and one content tree, hashed from files because git ignores them here.

## scripts/lib-local-images.sh
- Above its GC line the kubelet deletes images that no pod uses yet, even one imported earlier in the same build; docker still has it.

## scripts/lint-migrations.sh
- Old and new pods overlap in a rollout, and a rollback runs the old binary on the new schema, so migrations must expand, then
  contract. A required column without a default breaks inserts from old pods.

## scripts/move-object-store.sh
- Steps: `switch-help`, `copy`, `verify`, `copy-back`, `app-key`, `drop-old-keys` (after the next deploy). Both stores must run.
- Before the switch `copy` makes an exact mirror; afterwards it only adds what RustFS lacks. Nothing is deleted from the source.

## scripts/port-forward-k3s-infra.sh
- labproxy is forwarded to 18081 because a local docker-proxy holds 8081.

## scripts/promote-release-images.sh
- Retags what CI built, `<from-tag> <to-tag>`: the image that passed the tests is the one that ships.

## scripts/prune-ghcr.sh
- ponytail: untagged versions are left alone, they can be parts of a kept multi-part image; resolve the indexes first if they take real space.

## scripts/prune-host.sh
- Never remove lab images, verify caches or the ensure-go toolchain: the next build would verify labs again for hours.
- Root cron runs an installed copy hourly; after editing run `sudo install -m 0755 scripts/prune-host.sh /usr/local/bin/mindforge-prune-host.sh`.
  Cron line: `17 * * * * /usr/local/bin/mindforge-prune-host.sh --apply >> /var/log/mindforge-prune.log 2>&1`.
- The Go cache is capped by size, not age: builds refresh mtimes, so busy CI never ages entries out.
- `prune_files` uses xargs because `find -delete` implies `-depth`, which disables `-prune`.
- `fstrim` returns freed blocks, so the sparse VHDX on Windows can shrink.

## scripts/push-lab-images.sh
- `localhost:5000` serves students on the production host, so an unverified push is refused. `--bootstrap` adds only missing
  tags; `--unverified` overwrites every tag and is for dev boxes.
- An image in the record is never built here: its recorded id is pushed and must then be what the registry serves.
- The registry container belongs to the systemd unit when installed; do not start a second one.
- The `registries.yaml` test uses no sudo, which would wait forever for a password without a TTY.

## scripts/restore-drill.sh, restore-drill-k8s.sh
- Argument: a backup or dump (default newest). `BACKUP_AGE_IDENTITY` is needed for encrypted ones. Production data is only compared, never changed.
- Accounts on the backup's ledger must be erased in the dump, because the ledger is taken first.

## scripts/restore-k8s.sh
- Loads the dump into a new database beside the live one and swaps the names, instead of `--clean` on the live one: a bad
  dump is found while the site still runs, and the earlier data stays as `<db>_before_<time>` until it is dropped by hand.
- The closing `SELECT 'loaded'` proves the stream arrived whole; a reset `kubectl exec` stream would otherwise commit a part.
- No flag skips the typed confirmation, on purpose.
- The safety dump is taken after the app stops, so it holds the last writes. `BACKUP_KEEP` is raised so that dump cannot
  push out the one being restored.
- The backend starts before the frontend, so erased accounts are gone again before the site is back.

## scripts/restore-prod.sh
- Destructive: overwrites Postgres, storage and Caddy TLS state. Arguments: `latest` or a backup name, and `--yes`.
- Erasure ledgers are collected before the services stop and replayed after they are back, so accounts erased since the
  backup stay erased. `ERASURE_LEDGER=<file>` adds ids kept off-host.
- Migrations run after the restore, because the running code may expect a newer schema than the dump has.

## scripts/setup-dev-box.sh
- Next dev must run under real Node: under bun it cannot load Turbopack-hashed externals such as postcss.
- A separate database, not a schema: the baseline migration hard-codes `public.`. Through the port-forward it counts as local, so fixtures seed on boot.
- `LAB_TOKEN_SECRET` must equal the in-cluster labproxy's. Without a labset import every platform lab stays unpublished.

## scripts/setup-k3s-local.sh
- Do not install the Gateway API CRDs yourself: Traefik's `traefik-crd` chart owns them, and Helm refuses to adopt others.
- The Traefik config must exist before the bundled chart installs, and is copied only when it differs, because k3s watches its mtime.
- `registries.yaml` is needed because containerd refuses a plain-HTTP registry.

## scripts/setup-monitoring.sh
- kube-prometheus-stack is installed only when absent and never upgraded; `ALERTMANAGER=1` uses the installed chart version for that reason.
- Callers treat a failure as a warning. The `sed` on the datasource uid bridges compose ("Prometheus") and the chart ("prometheus").

## scripts/setup-sysbox-local.sh
- `{{ template "base" . }}` must come first in `config.toml.tmpl`; without it the file replaces k3s's whole containerd config.
- It does not install sysbox-ce, and does not apply the `mindforge.io/sysbox-only` taint: on a single node that blocks every other Pod.
- `adopt_chart_object` labels objects as release-owned, so the later helm install adopts them instead of refusing.

## scripts/staging.sh
- Generated data and made-up secrets only; `ENV=development`, so no email. Outside services stay empty so it cannot reach a real account.
- No Piston: a second privileged pod would share the host's cgroup tree with the live one.
- Isolation test also probes the cluster API, which is open to all pods: seeing it proves the check can tell open from closed.
- `strict` scales the apps to zero: old and new pods together do not fit beside the live site, and Postgres would stay Pending.

## scripts/start-dev-native.ps1
- Each forward is its own hidden `wsl.exe`: children of a one-shot `wsl -e bash -c` die when it returns, even with nohup.
- The command is quoted by hand because `Start-Process -ArgumentList` joins elements without quoting them.

## scripts/tailscale-serve.sh
- Port 8443, not 443: k3s publishes Traefik on host port 443, which takes tailnet :443 first. Tailnet only, never `tailscale funnel`.

## scripts/test-k8s-labs.py
- `LAB_SETUP_USER=labuser` reproduces the backend, which runs setup as the image's default user. Scripts go in as a `bash -c`
  argument so that commands reading stdin cannot swallow the rest.

## scripts/update-prod.sh
- Nothing is restored automatically on failure, because rolling data back is a judgment call; it prints the commands.

## scripts/verify-k3s-local.sh
- Checks that the API server advertises only node addresses: an old DHCP lease left there made part of the in-cluster API calls time out.
- The nested-Docker test uses the real image and Pod shape, to catch a missing node label or `emptyDir` limit; its requests are small so it fits on a busy node.
- The test pod is force-deleted after 60 s, because sysbox can fail to kill it and later deploys would wait.

## scripts/verify-public.sh
- If the backend demands a captcha token, the login page must render the widget, else nobody can sign in by email.
- The Google start must carry a `redirect_uri` on this host; a wrong `BACKEND_URL` breaks sign-in.

## scripts/windows/compact-wsl-disks.ps1
- WSL `.vhdx` files only grow; deleting files inside does not shrink them. Run as Administrator; it stops Docker Desktop and WSL first.

## scripts/wsl-autostart.ps1
- Restarts pods stuck in `Unknown`, which Traefik and Piston have hit after WSL2 resumes. Registered in Task Scheduler "At log on".
