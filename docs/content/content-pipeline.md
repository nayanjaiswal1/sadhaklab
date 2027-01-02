# Content Pipeline

Courses are written as readable bundle folders. `mf` builds them into immutable bundles named by digest, and the app serves
them as releases. First-party courses are published with `mf`; an organization (tenant) uploads its own bundles through the
API. The step-by-step checklist is [course-recipe.md](course-recipe.md).

## Where it lives

```
content/bundles/<slug>/      source of truth: course.yaml, modules/, labs/, i18n/
   | mf build                validate, lint, render; write <slug>.bundle.tgz and manifest.json (digest)
   | mf verify               run the labs in sandboxes; result JSON for that exact digest
   v
mf publish                   first party: next release, activated in one transaction
POST .../content/imports     tenant: draft release -> verified -> approved -> pinned or track latest
   v
PostgreSQL rows (ids are UUIDv5 of stable_key) + blob storage
```

| Path | Owns |
|---|---|
| `backend/internal/contentpipeline/bundle` | Folder format and the lossless conversion between folder and canonical form |
| `.../canonical` | Canonical model, validation, deterministic ids |
| `.../generator` | Renders canonical docs to idempotent SQL |
| `.../lint` | Static checks (rules in [course-recipe.md](course-recipe.md#lint-rules)) |
| `.../release`, `.../verify`, `.../drift`, `.../baseline` | Release build, lab verification, drift checks, baseline ids |
| `backend/internal/contentrelease` | Release lifecycle, activation, tenant API, approval, pins, yank |
| `backend/cmd/mf` | The CLI. `go run ./cmd/mf` from `backend/`, or `/app/mf` in the backend image; no arguments prints the usage |
| `backend/cmd/coursegen` | Platform lab blocks only (`blocks sync`, `verify`, `import`, `publish-labset`); see `docs/labs/debug-labs.md` |
| `content/lab-blocks/` | Platform lab blocks; bundle recipes name them as `key@version`, and a version never changes |
| `lab-images/` | Lab images, released with the platform, not with content |
| `content/baseline-ids.json` | Row ids for the offline drift check |

`content/` and `lab-images/` come from a private repo: [content-repo.md](content-repo.md).

## Rules

- **Never change a published `stable_key`.** Row ids derive from it (`canonical/ids.go`), so a new key loses the learner's
  progress. Rename through `aliases` in `course.yaml`.
- Removing an entity soft-deletes it. Ingest never deletes rows that hold progress.
- **Publishing fails closed.** `mf publish` refuses a bundle without a passing verify result for its exact digest, unless that
  digest is already active. Recipe and code labs are skipped by the verifier and need `--blocks-verified`, which is set only
  after `coursegen blocks verify` passed. Writing needs `--yes`.
- The bytes behind a published digest never change. Tenant lookups by digest are limited to that tenant.
- Graders and solutions never reach any API or learner payload. Quiz answers stay on the server until the learner submits.
- Imports have a size cap (16 MiB) and a file-count cap, and refuse symlinks, traversal, absolute paths and unknown files.
  Scripts run only in sandboxes.
- **Never change a lab image and content in the same PR.** Bundles name images by tag, so the digest does not cover the image.
  `mf verify` records the image ids it ran on, and `mf publish --served-images` refuses a result from an image other than the
  one the registry serves.

## Release lifecycle

`draft -> verified`, and either can become `yanked`.

- **draft:** imported or built, not served.
- **verified:** a passing result exists for the exact digest. A tenant release also needs approval unless the organization
  turned it off. Tenant rules are stricter: no skipped labs, no recipe labs, every lab gradable.
- **yanked:** never served or activated again. New sessions and enrollments refuse it; running ones keep their rows. Yanking
  the active release activates the newest other release that can be served, or unpublishes the course if there is none.

An organization serves one release per course: a pinned one, or the latest. Enrollments and lab sessions keep the version they
started on (`enrollments.release_id`, `lab_sessions.task_version_id`), so content never changes under a learner. Certificates
are never revoked by a content change.

Permissions for `/api/orgs/{id}/content`: `content.read` lists; `content.import` uploads, verifies, submits, pins and yanks;
`content.approve` decides. Uploading the same bundle again returns the release that holds it.

## Publishing

Local: `make seed-courses`, which runs `scripts/db-seed-courses.sh`.

The ideapad, by hand and in this order (commands in [release.md](../ops/release.md), "Labs and course content"):

1. `ci-lab-runtime.sh` says what is needed. `labs_missing=true`: the verify cache lacks a recipe. `bundles_stale=true`: the
   record of verified images is missing or no longer matches the images.
2. `ci-lab-artifacts.sh` and `ci-bundle-verify.sh`.
3. `import-lab-artifacts.sh --assemble-only`. It must pass before the deploy.
4. Deploy, then rehearse the publish with `DRY_RUN=1`, which rolls back.
5. `push-lab-images.sh`.
6. `db-seed-courses.sh`, which publishes every course.
7. `import-lab-artifacts.sh`, for the platform recipe labs.
8. `mf drift --db`.

GitHub Actions never runs labs. It runs the Go tests, which include the offline drift check, and the tests of the CI scripts.
`scripts/content-release.sh` can publish content changes by itself: see [content-repo.md](content-repo.md#publishing-to-the-ideapad).

- **The verified image is the pushed image.** `scripts/lib-lab-images.sh` rebuilds an image only when its Dockerfile or copied
  files change, and remembers the id in `LAB_IMAGE_STATE_DIR`. `ci-bundle-verify.sh` writes the ids to `VERIFIED_IMAGES_FILE`
  only when every bundle passed. `push-lab-images.sh` pushes those ids and fails unless the registry then serves exactly them.
  If it reports a missing id, run `ci-bundle-verify.sh` again.
- A newer base image or apt package is picked up only when the inputs change. Delete the image's `build.*` state file to force
  a rebuild; its labs then run again.
- **Window.** Pods pull lab images by tag. From the image push until steps 6 and 7 finish, new images serve old content. If
  step 6 or 7 fails, that mix stays until a later run succeeds. Courses commit one by one.
- **Verify cache** (`mf verify --cache`): one entry per passed lab, keyed by lab, seeds, runtime, image id and checker id.
  `scripts/checker-id.sh` hashes the verifier's sources, `go.mod` and `go.sum`, so any change there, even a dependency bump,
  verifies every lab again once.

### Undo

- A bad first-party release: publish the previous bundle, or yank the release.
- `mf backfill` moves a course from the old seed tables onto release 1 of its bundle, one transaction per course.
  `mf backfill --unbackfill SLUG` reverses it.
- `mf publish --bootstrap` creates a course that is not in the database at all.

## Known Constraints When Authoring Lab Tasks

Read this before writing a `verification_script` for the `mindforge/lab-k8s:1.31` sandbox (`lab-images/lab-k8s/`). It runs a
real control plane with `kwok` in place of the kubelet: objects really reconcile, but containers are fake.

1. **No container process exists.** `kubectl exec`, `logs` and `port-forward` fail, probes never run, and images are never
   pulled, so a misspelled image still goes `Running`. Check control-plane state (`kubectl get ... -o jsonpath=...`), never
   runtime output. Lesson text sends learners to minikube or kind for exec and logs.

2. **`kube-controller-manager` runs an explicit `--controllers` list** (`lab-images/lab-k8s/entrypoint.sh`): `deployment,
   replicaset, daemonset, statefulset, job, cronjob, ttl-after-finished, persistentvolume-binder, pvc-protection,
   pv-protection, namespace, endpoint(slice), resourcequota, garbagecollector, node-lifecycle-controller,
   taint-eviction-controller, podgc, disruption, horizontalpodautoscaling`. Do not drop these:
   - `taint-eviction-controller` needs `node-lifecycle-controller`, which registers the `spec.nodeName` pod index.
   - Without `pvc-protection`, deleting a PVC hangs forever, because the admission plugin adds its finalizer.
   - Without `disruption`, drains are refused, because the PDB status is never computed.

   Absent by design: a storage provisioner (labs create PVs first), metrics-server (HPA `TARGETS` shows `<unknown>`), an
   ingress controller (Ingress objects are stored but route nothing) and authorization (`kubectl auth can-i` always says yes,
   so RBAC labs check the Role and RoleBinding objects). Pod Security Admission is active, so `enforce` labels really reject
   pods. `helm` v3 is installed, and charts must be local because the lab network has no internet.

   A manifest with the annotation `kwok.x-k8s.io/node: fake` registers an extra node, for DaemonSet, drain and spreading labs
   (`node2.yaml` of the DaemonSet lab in `content/bundles/fast-kubernetes/labs/`).

3. **Test every lab on the real image before publishing.** `mf verify` does it for a bundle;
   `python scripts/test-k8s-labs.py content/bundles/<course>/labs/<key>` does one lab (env `LAB_IMAGE`). If
   `lab-images/lab-k8s/` changed, rebuild first:
   `docker build -t mindforge/lab-k8s:1.31 -f lab-images/lab-k8s/Dockerfile lab-images/lab-k8s`.
