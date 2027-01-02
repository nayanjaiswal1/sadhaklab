# Versioning, releases and deployment

How a change goes from a PR to sadhaklab.in, how it is versioned, and how to undo it.

## Where it lives

| File | Role |
|---|---|
| `.github/workflows/release.yml`, `release-please-config.json`, `.release-please-manifest.json` | version bump, changelog, tag, GitHub Release |
| `.github/workflows/pr-title.yml`, `.github/dependabot.yml` | Conventional Commit PR titles, weekly dependency PRs |
| `scripts/deploy-by-hand.sh` | build the checked-out commit on the ideapad and deploy it |
| `.github/workflows/deploy.yml`, `scripts/promote-release-images.sh` | build and push release images to ghcr, tag `:<sha>` as `:vX.Y.Z` |
| `scripts/deploy-ideapad.sh` | deploy a release from those images (rolls back on failed rollout or smoke test) |
| `scripts/deploy-k8s.sh` | Secret + `helm upgrade`; refuses unpinned tags |
| `backend/db/migrate.go`, `server migrate` | migrations under an advisory lock |
| `GET /api/version` | running version, commit, build number |

## Rules
- Beta: versions stay `0.x`; breaking changes use a `feat!:` title. Exit beta with `release-as` in
  `release-please-config.json` once the API is stable, staging is permanent and a restore drill is agreed.
- One version for backend, frontend and chart, tag `vX.Y.Z`. `CHANGELOG.md` and version numbers
  (`.release-please-manifest.json`, `frontend/package.json`, `Chart.yaml`) are written by release-please, never by hand.
- `fix:` bumps patch, `feat:` minor, `feat!:` / `BREAKING CHANGE:` minor while pre-1.0. `docs/chore/test/ci/refactor` release
  nothing.
- Trunk only: short branch, PR into `master`, squash-merge. Hotfixes take the same path.
- Never deploy `latest`. Lab sandbox images are addressed by tag; `push-lab-images.sh` pushes exactly the verified image ids
  ([content-pipeline.md](../content/content-pipeline.md)).
- Nothing deploys a merge by itself. `deploy/host/mindforge-deploy-poll.timer` deploys every new release but
  `install.sh` does not enable it. Do not enable it while deploying by hand: it sees that `/api/version` is not the release
  tag and replaces the hand deploy with the latest release.

## Steps
### Deploy by hand
On the ideapad, clean checkout of the commit to ship, CI green:

```bash
git fetch origin && git checkout origin/master
bash scripts/content-sync.sh          # the backend image embeds the lab blocks
bash scripts/deploy-by-hand.sh        # optional argument: public host (default sadhaklab.in)
```

Needs `k8s/secrets.ideapad.env` in the checkout. It refuses a dirty checkout (images are tagged with the commit), then:

1. `disk-guard.sh`: above 85% disk, trim unused Docker volumes and build cache, or stop.
2. `backup-db.sh`: dump to `~/mindforge-db-backups`, newest 7 kept.
3. `ensure-infra-images.sh`: MinIO, Piston and RustFS images in the local registry.
4. `build-k3s-local-images.sh all`: build with the domain baked in, import into k3s.
5. `staging.sh check` on a throwaway copy ([staging.md](staging.md)); a failure leaves the live site untouched.
   `SKIP_STAGING=1` skips it for an urgent fix.
6. `cpu-room.sh 600`, then `deploy-k8s.sh ideapad` (Secret, `helm upgrade --atomic`).
7. `verify-public.sh`. A failure here does not roll back; run `helm rollback mindforge -n mindforge`.
8. `setup-monitoring.sh` (a failure only warns).

A hand deploy sends no failure alert (`ci-notify.sh` is called by `deploy-ideapad.sh` only).

### Release
Review and merge the release PR that release-please keeps open: it tags `vX.Y.Z`, creates the GitHub Release and `deploy.yml`
pushes the images. If there is a merged release PR but no tag, re-run the release workflow.

### Labs and course content
Needed when `lms-content`, the lab images or the verifier changed. Not run by any deploy. Run on the ideapad (nested-docker
labs need sysbox) in the checkout being deployed. The first run after an image or verifier change verifies every lab and can
take hours.

```bash
export KUBECONFIG=$HOME/.kube/config
export VERIFIED_IMAGES_FILE=$HOME/.cache/mindforge-verified-lab-images
export LAB_VERIFY_CACHE=$HOME/.cache/mindforge-lab-verify LAB_CACHE_DIR=$HOME/.cache/mindforge-lab-verify
bash scripts/content-sync.sh
# image builds only get CPU the live site does not want
sudo systemctl set-property --runtime mindforgebuild.slice CPUWeight=idle && sudo systemctl start mindforgebuild.slice
export LAB_BUILD_CGROUP=mindforgebuild.slice

# 1. Verify, before the deploy
bash scripts/ci-lab-runtime.sh                                   # prints layers=, bundles_stale=, labs_missing=
LAB_DEBUG_LAYERS=<layers> bash scripts/ci-lab-artifacts.sh       # platform recipes; needed when labs_missing=true
bash scripts/ci-bundle-verify.sh bundle-verify                   # course bundles; records the verified image ids
rm -rf labset
LAB_IMAGE="$(bash scripts/ci-lab-runtime.sh recorded)" bash scripts/import-lab-artifacts.sh \
  --target k8s --from-cache "$LAB_VERIFY_CACHE" --assemble-only labset   # every platform lab has an artifact

# 2. Deploy
bash scripts/deploy-by-hand.sh

# 3. Publish, after the deploy
export SEED_TARGET=k8s VERIFY_DIR=bundle-verify SERVED_IMAGES="$VERIFIED_IMAGES_FILE" MF_BLOCKS_VERIFIED=1
DRY_RUN=1 bash scripts/db-seed-courses.sh                        # rehearsal, rolled back
bash scripts/push-lab-images.sh                                  # pushes exactly the recorded ids
bash scripts/db-seed-courses.sh
rm -rf labset
bash scripts/import-lab-artifacts.sh --target k8s --from-cache "$LAB_VERIFY_CACHE" labset
kubectl -n mindforge exec deploy/backend -- /app/mf drift --db
rm -rf labset lab-cache-new bundle-verify
```

- Stop at the first command that fails. Set `MF_BLOCKS_VERIFIED=1` only after the `--assemble-only` step passed.
- `labset`, `lab-cache-new` and the verify cache hold graders: never share them.
- A pass is stored under the lab's content, image id, runtime class and checker id; images are rebuilt only when their inputs
  change (`scripts/lib-lab-images.sh`). Keep `~/.cache/mindforge-lab-image-state` and `~/.cache/mindforge-bundle-verify`:
  without them everything is rebuilt and reverified.
- `lms-content` pins base images by digest, downloads by sha256, Python by `constraints.txt`, the React scaffold by lockfile;
  change version and checksum together. `apt`/`apk` packages, the `lab-sec` Trivy database and the two `lab-debug` editor
  extensions are not checksum pinned. Merging its monthly Dependabot PR reverifies every lab.
- `scripts/content-release.sh` publishes on its own only when enabled ([content-repo.md](../content/content-repo.md)) and the
  running version equals the checkout's tag, so it skips after a hand deploy.

## Check
- `https://sadhaklab.in/api/version`: a hand deploy reports the 8-char commit sha, a release image `vX.Y.Z`.
- Settings pages show `Build vX.Y.Z` on release images only (`NEXT_PUBLIC_APP_VERSION`).
- Not run by automation around a hand deploy:

| Check | Command | Without it |
|---|---|---|
| Lab verification and publish | "Labs and course content" | broken labs reach students; old content stays served |
| Content drift | `kubectl -n mindforge exec deploy/backend -- /app/mf drift --db` | hand edits of course rows go unnoticed |
| Cluster check | `bash scripts/verify-k3s-local.sh` | dead API server address or broken nested-docker labs go unnoticed |
| Migration lint of direct pushes to master | `bash scripts/lint-migrations.sh <last deployed commit>` | CI lints pull requests only |
| Cluster setup changes | `setup-k3s-local.sh`, `setup-sysbox-local.sh` | they never reach the box |

## Undo

| Situation | Action |
|---|---|
| Upgrade fails (migration, pods not ready) | nothing: `helm --atomic` rolls back |
| Bug in a deployed build | `helm rollback mindforge -n mindforge`, then fix forward. Applied migrations stay applied |
| Bad data or destructive migration | restore the pre-deploy dump from `~/mindforge-db-backups` (below) |

k3s dumps are plain `pg_dump` without `--clean`: restore into an empty database with writers stopped, never over a populated
one. No script does this for k3s. `scripts/restore-prod.sh` is for the Compose stack only ([backup-dr.md](backup-dr.md)).

```bash
gunzip -c <file> | kubectl -n mindforge exec -i postgres-0 -- sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

## Database migrations
- `backend/db/migrations/*.sql` apply in name order, each in a transaction, by the `migrate` init container
  (`templates/backend.yaml`) before the new backend serves; a failure keeps the old pods and rolls back.
- `pg_advisory_lock` serialises concurrent runners. It needs a direct Postgres connection (not a transaction pooler).
- Expand then contract, because a release must work against the previous release's schema: N adds the column and writes both,
  N+1 switches reads and backfills, N+2 drops the old one. Never rename or drop a column in the release that stops using it.
- Dev (`backend/.env`, Neon) and the deployed in-cluster Postgres are different databases.

## Nightly image scan
`nightly.yml` scans master's backend, frontend and Piston builds, the latest release's app images and the chart's
third-party images, and fails on a fixable CRITICAL or HIGH CVE.
- Our images: fix and release; accept only in `.trivyignore`.
- Third-party: move to a fixed image; if none exists, list the CVE with `expired_at` in
  `.github/accepted-cves/<image name>.yaml` (that image only, until that date).
- Piston is built from `k8s/images/piston`: after a fix raise its tag in `values-ideapad.yaml`.
- MinIO is not scanned (no public image; the live site does not run it).

## Limits and open problems
- `master` has no branch protection (checked 2027-01-02): require `ci-ok` and `conventional-title`.
- `RELEASE_PLEASE_TOKEN` (PAT with contents + pull_requests write) is not set, so CI does not run on the release PR.
- Staging is a throwaway copy with demo data: try risky migrations on a restored backup first.
- The frontend image is tied to one domain (`NEXT_PUBLIC_*` baked in).
