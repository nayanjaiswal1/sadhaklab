# Local Kubernetes dev: k3s in WSL

Runs the whole stack on k3s in WSL2 with the Helm chart the cloud deploy uses (`k8s/chart/mindforge`, `values-dev.yaml`),
plus hot-reload dev against a k3s box (`make dev-k3s`).

## When

To test the real deploy path (Gateway API, RBAC, NetworkPolicy, limits) rather than only the code.

## Rules

- Gateway API through k3s's bundled Traefik, not ingress-nginx (retired upstream). The provider is off by default;
  `k8s/local-cluster-setup/traefik-gateway-helmchartconfig.yaml` enables it. Traefik listens on 8000/8443 inside, and a
  Gateway listener port must equal the entryPoint port, hence `gateway.httpPort`/`httpsPort` in `values-dev.yaml`.
- Local TLS is a self-signed ClusterIssuer named `letsencrypt-prod`, so the chart needs no per-environment patch.
- Host `mindforge.127.0.0.1.nip.io`: resolves to 127.0.0.1 without editing the hosts file.
- App images (backend, labproxy, frontend) are built locally and imported into k3s's containerd (a separate store from
  Docker's). Lab images go through a registry (`localhost:5000`), because content and `LABS_IMAGE_PROFILES` use bare
  names; the backend prepends `LABS_IMAGE_REGISTRY` only in the Pod spec.
- On a host that serves students never run `push-lab-images.sh --unverified`: a served tag moves only with a
  `VERIFIED_IMAGES_FILE` record. Without a record or flag the script refuses to write to `localhost:5000`.

## Steps

### One-time setup

Inside WSL. Work on WSL's filesystem, not `/mnt/c` (slow). WSL2 can silently sync directories as empty: compare file
counts before debugging an unexplained build failure.

```bash
rsync -a --delete --exclude node_modules --exclude .next --exclude .pnpm-store --exclude bin \
  /mnt/c/<path to the checkout>/ ~/mindforge/
cd ~/mindforge
bash scripts/content-sync.sh            # private content: lab images and lab blocks the build needs
bash scripts/bootstrap-k3s-local.sh
```

Bootstrap runs `setup-k3s-local.sh`, `setup-sysbox-local.sh` (only if `sysbox-runc` is installed),
`build-k3s-local-images.sh`, `push-lab-images.sh --bootstrap`, `deploy-k8s.sh dev`, `verify-k3s-local.sh`. It needs
`k8s/secrets.dev.env` (from `k8s/secrets.env.example`). Then open https://mindforge.127.0.0.1.nip.io and accept the
certificate warning.

### Nested-docker labs

Install sysbox-ce yourself (github.com/nestybox/sysbox/releases), then `bash scripts/setup-sysbox-local.sh`. Set
`LABS_NESTED_DOCKER_RUNTIME_CLASS=sysbox-runc` in `backend/.env` and restart the backend: without a RuntimeClass the
Kubernetes runtime refuses `nested-docker` images (Kubernetes has no `--cap-add` equivalent).

### Lab images

```bash
bash scripts/push-lab-images.sh --bootstrap                  # push only tags the registry lacks
bash scripts/push-lab-images.sh --unverified                 # dev box only: rebuild and overwrite every tag
REGISTRY=ghcr.io/<user> bash scripts/push-lab-images.sh      # another registry: build and push all
```

The image list is `scripts/lib-lab-images.sh`; add new images there only.

### Redeploy after a code change

```bash
bash scripts/build-k3s-local-images.sh
bash scripts/deploy-k8s.sh dev
kubectl rollout restart deployment/backend deployment/frontend deployment/labproxy -n mindforge  # same :local tag
```

### Hot-reload dev on a remote box (`make dev-k3s`)

Box setup once: `bash scripts/setup-dev-box.sh`, which also runs `scripts/tailscale-serve.sh`. `scripts/dev-k3s.sh`
port-forwards Postgres (database `mindforge_dev` on the cluster, :15432), piston and `svc/minio` (:19000), runs labproxy
natively (:18081) and Air plus `next dev`, all on 127.0.0.1. Redis comes from `backend/.env`.

- Object storage in `backend/.env`: `MINIO_ENDPOINT` and `MINIO_PUBLIC_ENDPOINT` `127.0.0.1:19000`, both `*_USE_SSL`
  `false`, `MINIO_ACCESS_KEY`/`MINIO_SECRET_KEY` = `MINIO_ROOT_USER`/`MINIO_ROOT_PASSWORD` of `mindforge-secrets`.
- Remote access is tailnet only (`https://<host>.<tailnet>.ts.net:8443`, because Traefik holds :443). Never
  `tailscale funnel`. Without Tailscale: `ssh -L 3000:localhost:3000 <user>@<box>`.
- Keep `.env` and `backend/.env` at mode 600. If `DATABASE_URL` points at Neon (native dev without k3s), use a branch,
  never the production database.
- 4-CPU box: `LABS_CLEANROOM_MAX_CONCURRENT=2`, `LAB_VERIFY_PARALLEL_PER_ORG=1`, verify with `--parallel 1`. Scaling
  `deploy/backend` and `deploy/frontend` to 0 frees CPU, but `import-lab-artifacts.sh --target k8s` execs into
  `deploy/backend`.
- Live reload stops after load: set `NEXT_ALLOWED_DEV_ORIGINS=<box>.<tailnet>.ts.net` in `frontend/.env.local`, restart.

### Platform debug labs on the dev box

The app never builds platform labs; they are verified offline and imported
([debug-labs.md](../labs/debug-labs.md) "Platform labs: CI artifacts"). After editing a block or recipe:

```bash
cd backend && go run ./cmd/coursegen blocks verify --parallel 1 --artifact /tmp/labset-dev \
  --cache ~/.cache/mindforge-lab-verify --checker-id "$(bash ../scripts/checker-id.sh)" \
  ../content/bundles/<course>/labs/<lab>/recipe.yaml
cd .. && bash scripts/import-lab-artifacts.sh --target local --partial /tmp/labset-dev && rm -rf /tmp/labset-dev
```

The import compares the runtime stamp with `$LABS_IMAGE_REGISTRY/mindforge/lab-debug:1`, so push the locally built
`mindforge/lab-debug:1` there first (never on the host that serves students). The labset holds graders and fix/cheat
overlays: delete it after the import.

### Deploy to the ideapad

From a clean checkout on the box: `bash scripts/deploy-by-hand.sh` ([release.md](../ops/release.md)).

### IDE pane blank or "Starting your IDE..." forever

- By default the IDE has its own origin `p<port>-<sessionId>.<LABPROXY_PREVIEW_DOMAIN>` and needs wildcard DNS and TLS,
  which `*.ts.net` and local k3s lack. Path mode serves it on the app origin: `NEXT_PUBLIC_LAB_IDE_PATH_MODE=1`
  (frontend) with `LABPROXY_IDE_PATH_MODE=true` and `LABPROXY_PUBLIC_PATH_PREFIX=/lab-ws` (labproxy;
  `dev-k3s.sh` and the chart with `preview.enabled=false` set these). Code: `backend/cmd/labproxy/ide_path.go`.
- Token "revoked or expired": :18081 is the wrong labproxy. The dev backend's Redis differs from the in-cluster one, so
  it must be the native labproxy of `dev-k3s.sh`, not `kubectl port-forward svc/labproxy`
  (`port-forward-k3s-infra.sh`). Restart `make dev-k3s` after editing its script.
- `ss -ltnp | grep 18081` must show labproxy, not kubectl. Restart Next after any `NEXT_PUBLIC_*` change.

### Adopt a kustomize-deployed cluster into Helm

The first `helm upgrade --install` fails with "exists and cannot be imported". Adopt each object; do not delete PVCs:

```bash
kubectl annotate -n mindforge <kind>/<name> meta.helm.sh/release-name=mindforge meta.helm.sh/release-namespace=mindforge --overwrite
kubectl label    -n mindforge <kind>/<name> app.kubernetes.io/managed-by=Helm --overwrite
```

`deploy-k8s.sh` creates a plain `mindforge-secrets`; check no workload still references an old hashed Secret before
deleting it.

### Stale API server address

Symptom: lab pods fail with `wait for running: context deadline exceeded`, the backend logs
`dial tcp 10.43.0.1:443: i/o timeout`, `k3s` logs `Remotedialer proxy error ... <old-ip>:6443`. Cause: the box changed
network and an old `/registry/masterleases/<old-ip>` row never expired. `scripts/verify-k3s-local.sh` fails on it.
Patching the EndpointSlice by hand does not stick. Fix (control plane down about a minute; running pods keep serving):

```bash
sudo systemctl stop k3s
D=/var/lib/rancher/k3s/server/db; B=$HOME/k3s-state-backup-$(date +%Y%m%d-%H%M%S); mkdir -p $B
sudo cp -a $D/state.db* $B/
sudo python3 - <<'PY'
import sqlite3
c = sqlite3.connect("/var/lib/rancher/k3s/server/db/state.db")
print(c.execute("update kine set deleted=1 where name='/registry/masterleases/<old-ip>' and deleted=0").rowcount)
c.commit()
PY
sudo systemctl start k3s
```

## Check

| What | Command |
|---|---|
| Everything | `bash scripts/verify-k3s-local.sh` |
| Pods | `kubectl get pods -n mindforge` (app), `-n mindforge-labs` (labs), `-n mindforge-piston` |
| Logs | `kubectl logs -n mindforge -l app=backend -f` |
| Gateway, cert | `kubectl get gateway,httproute,certificate -n mindforge` |
| API addresses are node addresses | `kubectl get endpointslice kubernetes -o jsonpath='{.endpoints[*].addresses}'` |
| Render without applying | `helm template mindforge k8s/chart/mindforge -f k8s/chart/mindforge/values-dev.yaml` |

## Undo

- App only (keeps cluster and addons): `helm uninstall mindforge -n mindforge`
- Everything, destroying cluster data: `sudo /usr/local/bin/k3s-uninstall.sh`

## Known local-only limitations

- Untrusted-certificate warning: no public domain, so no ACME.
- Piston needs privileged Pods; the chart's namespace labels allow it and k3s permits it by default.
- No dedicated sysbox node pool. The RuntimeClass tolerates the `mindforge.io/sysbox-only` taint for production; the
  single local node is only labelled `mindforge.io/sysbox=true`, since tainting it would block every other Pod. Do not
  treat this as validating production isolation.
