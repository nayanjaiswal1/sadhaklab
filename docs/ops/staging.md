# Staging: try a release before the live site gets it

`scripts/staging.sh` runs a throwaway copy of the app beside the live one on the ideapad (namespaces `mindforge-stage*`),
with the same images and Helm chart. `deploy-by-hand.sh` runs `check` before every deploy.

## Where it lives
`scripts/staging.sh`, `k8s/chart/mindforge/values-stage.yaml`, `k8s/secrets.stage.env` (generated, removed by `down`),
`e2e/load/`. The copy has its own database, files and made-up secrets, only demo accounts (`backend/db/fixtures/dev_seed.sql`),
sends no email and has no public address.

## Steps
On the ideapad, in a checkout whose images are already in k3s (`build-k3s-local-images.sh` or a hand deploy):

| Command | Does | Time |
|---|---|---|
| `bash scripts/staging.sh check` | up, strict, up, test, down | about 5 min |
| `... strict` | limited DB users and TLS as on the live site; scales deployments to 0, `up` again applies | 10 s |
| `... up [helm args]` | start and leave running (`IMAGE_TAG` defaults to the checkout's commit) | 2-3 min |
| `... test` | pages, sign-in, a test attempt, a code lab, data-store isolation, DB permission errors in logs | 1-2 min |
| `... load` | one minute of steady visitors, then CPU throttling, failed probes, restarts | 1-2 min |
| `... down` | delete the copy, its data and secrets file | 1 min |

Try a chart setting first: `bash scripts/staging.sh up --set networkPolicy.defaultDeny.enabled=true`.
Browse it from another machine: hosts entry `<ideapad address> stage.sadhaklab.in`, then `http://stage.sadhaklab.in`.

## Check: reading a failure
- `FAIL: / answered 504`: pods run but are unreachable; `kubectl -n mindforge-stage get pods`, `logs deploy/backend`.
- `FAIL: from another namespace, want only the cluster API reachable`: a network rule is missing; do not deploy that chart.
- `FAIL: the API smoke run missed its limits`: k6 names it; limits in [load-and-accessibility.md](../qa/load-and-accessibility.md).
- `FAIL: the app's database user lacks a right`: a grant or row-security scope is missing.
- Pod `Pending` with `Insufficient cpu`: the copy reserves CPU until `down` (`cpuRequestPercent`), and live lab starts compete
  for it. Do not leave a copy running.
- `only Nm of CPU is free to reserve` (`cpu-room.sh`): stopped before changing anything, because on a full node Postgres
  cannot restart. Wait for running labs to end.
- `only N MB of memory is free` (needs 2000): stop labs or a build first.

## Limits and open problems
- Starts from an empty database, so it does not rehearse a migration on real rows (the weekly restore drill and
  `helm --atomic` cover part of that).
- The frontend image is built for `sadhaklab.in`, so absolute links point at the live site.
- No Piston, so snippet running is untested (a second privileged pod would share the host's cgroup tree with the live one).
- Sandbox labs are not started; `scripts/e2e-dev-lab.sh` does that.
