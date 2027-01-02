# Deploy: Kubernetes (Helm)

`k8s/chart/mindforge` deploys the stack to a cluster. The live site is the `ideapad` values file, deployed by hand
([release.md](release.md)); domain setup is [public-domain.md](public-domain.md), full rebuild
[rebuild-from-scratch.md](rebuild-from-scratch.md), local test [local-k3s-dev.md](../dev/local-k3s-dev.md).

## Where it lives
- `k8s/chart/mindforge` (`values.yaml` plus `values-<dev|stage|prod|ideapad>.yaml`), `k8s/secrets.env.example`.
- `scripts/build-push-k8s-images.sh` (builds with `values-prod.yaml`'s domain), `scripts/deploy-k8s.sh`.
- Lab sandboxes are Pods when `LABS_RUNTIME=kubernetes` (default `docker`).

## Steps
Needs: Gateway API plus an implementation (e.g. Traefik), cert-manager with Gateway API support and a `letsencrypt-prod`
ClusterIssuer, a registry, a domain, `kubectl`, `helm`.

```bash
cp k8s/secrets.env.example k8s/secrets.prod.env   # fill in; change_me values are refused
# domain: k8s/chart/mindforge/values-prod.yaml (or pass DOMAIN=...)
REGISTRY=ghcr.io/youruser bash scripts/build-push-k8s-images.sh
IMAGE_REGISTRY=ghcr.io/youruser IMAGE_TAG=<tag printed above> bash scripts/deploy-k8s.sh prod
```

`deploy-k8s.sh` takes no backup; run `bash scripts/backup-db.sh` first on a cluster with in-cluster Postgres.

## Rules
- Any env but `dev` needs a pinned `IMAGE_TAG` (never `latest`).
- `helm upgrade` is `--atomic` only after the first install: on a first install it would delete the new PVCs.
- Helm owns every object: no `kubectl patch/edit/apply -k` on them (CI `check-deploy-config.sh` rejects kustomize).
- Hardening lives in `templates/hardening.yaml`:
  - Backend HPA (`autoscaling.backend.enabled`, off; `replicas.backend` is ignored when on). Keep
    `maxReplicas x pool_max_conns` inside the Postgres budget ([database-scaling.md](database-scaling.md)).
  - PodDisruptionBudget `minAvailable: 1` for backend and frontend only with 2+ replicas, so a single node can drain.
  - Default-deny ingress (`networkPolicy.defaultDeny.enabled`, off by default, on in `values-ideapad.yaml`). It allows the
    app namespace, `kube-system` (Gateway), `monitoring` and `extraIngressNamespaces`. Add cloudflared's namespace before
    enabling. Postgres, Redis and object storage keep their own allow-lists; lab pods are denied.

## Limits and open problems
- The chart default `objectStore.engine: minio` points at a MinIO image that is no longer published. A new cluster sets
  `objectStore.engine: rustfs`, `rustfs.enabled: true`, `minio.enabled: false`, as `values-ideapad.yaml` does.
- Under k8s a lab `setup_script` runs as the image's default user, not root.
- Piston needs a privileged Pod or, with `piston.sandbox: sysbox`, a node with sysbox ([labs.md](../labs/labs.md),
  "Piston sandbox"). If neither is possible, set `piston.enabled: false` and point `config.PISTON_URL` elsewhere.
- Postgres is in-cluster only with `postgres.inCluster: true` (default external, `DATABASE_URL`). Redis and object storage
  run in-cluster.
- Lab pods have no internet access; the per-lab switch is in [labs.md](../labs/labs.md), "Egress Control".
