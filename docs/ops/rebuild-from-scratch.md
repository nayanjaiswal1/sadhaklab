# Rebuild production from scratch

Stand the ideapad deployment up again (new box, wiped cluster or new domain). Everything not under "You provide" is
automatic.

## You provide

| Input | Used for | How to get it |
|---|---|---|
| `secrets.env` | cluster Secret (`k8s/secrets.env.example` lists the keys) | copy the example, fill from `<secrets dir>` |
| Read access to `nayanjaiswal1/sadhaklab`, `lms-content`, `kit` | checkout, course content, image builds | GitHub login on the box or deploy keys ([content-repo.md](../content/content-repo.md), [shared-kit.md](../dev/shared-kit.md)) |
| `CLOUDFLARE_API_TOKEN` | domain, tunnel, DNS, Turnstile | scopes in [public-domain.md](public-domain.md) |
| Registrar nameservers | zone activation | the two printed by `add-domain.py` |
| Google OAuth URIs | Google sign-in | [public-domain.md](public-domain.md) |

## Steps
1. k3s and add-ons: `scripts/setup-k3s-local.sh` (Traefik Gateway API, cert-manager, sysbox, local registry).
2. Clone on the box, put the secrets at `k8s/secrets.ideapad.env`, run `bash scripts/content-sync.sh` and
   `sudo bash deploy/host/install.sh` (backup, restore-drill, prune and registry-sync timers).
3. Fix the data-store settings for a first install. `values-ideapad.yaml` has `datastoreTLS.plaintext: false` and the limited
   database users do not exist yet, so:
   - set `datastoreTLS.plaintext: true` (commit it; the deploy refuses a dirty checkout);
   - in the secrets file use `postgres://<owner>:<password>@postgres:5432/<db>?sslmode=disable` for both `DATABASE_URL` and
     `LABPROXY_DB_URL`, and `redis://:<password>@redis:6379/0` for both Redis URLs (the example file points at Neon).
4. `scripts/add-domain.py <domain>`, then the registrar and Google steps.
5. `bash scripts/deploy-by-hand.sh` ([release.md](release.md)). On a fresh database its smoke test fails until step 6, and
   it then exits before setting up monitoring.
6. Content and labs: "Labs and course content" in [release.md](release.md). On a fresh registry run
   `bash scripts/push-lab-images.sh --bootstrap` first.
7. `bash scripts/setup-monitoring.sh`, then restore data-store hardening: steps 2 and 3 of "Turn them on" in
   [server-hardening.md](server-hardening.md).

Restoring data instead of starting empty: the off-site copy, [backup-dr.md](backup-dr.md).

## Rules
- Never `kubectl patch/edit` chart objects (the next deploy reverts it).
- Never reset the database to "start clean": it deletes users and progress, and the baseline creates an empty schema only. A
  reset is safe only together with a content publish.
- Never commit `k8s/overlays/` or `k8s/secrets.*.env` (git-ignored; gitleaks fails CI).
- Keys missing from the secrets file keep the live cluster value; optional ones default empty; `PRESENCE_ID_SECRET`,
  `DIGEST_UNSUBSCRIBE_SECRET` and `METRICS_TOKEN` are generated on first deploy; any other missing key stops the deploy.

## Guards already in place

| Failure | Guard |
|---|---|
| Chart or deploy script deleted by an unrelated PR, or pointing at missing files | CI `deploy-config` (`scripts/check-deploy-config.sh`): required files exist, chart renders for every values file, every named repo path exists, no kustomize |
| Site "up" but unusable (no content, labs 404, wrong Google redirect) | `scripts/verify-public.sh` fails the deploy script |
| Fresh database without content | `scripts/db-seed-courses.sh` (`mf publish --all --bootstrap`), by hand |
| Database built from another migration chain | the backend refuses to start and names the diverging migrations |
| Bad migration loses data | `scripts/backup-db.sh` before every `deploy-by-hand.sh` / `deploy-ideapad.sh` run (newest 7, same box) |
