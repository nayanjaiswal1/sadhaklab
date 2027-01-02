# Runbooks: Prometheus alerts

One section per alert in `k8s/local-cluster-setup/monitoring/mindforge-alerts.yaml` (each alert's `runbook_url` points at a
heading here, so keep the names). Node disk alerts (`disk-alerts.yaml`): [disk-pressure.md](disk-pressure.md).

## Where it lives
- `scripts/setup-monitoring.sh` applies rules, dashboards and scrape targets (`pod-monitors.yaml`: backend with
  `METRICS_TOKEN`, Traefik). All three k3s deploy scripts run it.
- `bash scripts/check-alerts.sh` runs promtool and amtool (CI, via `check-deploy-config.sh`).

## Turn on alert mail
Off until done once on the k3s host:
1. Set `ALERT_EMAIL` in the app secrets file the deploy uses (`k8s/secrets.ideapad.env` in the checkout for a hand deploy,
   `~/mindforge-secrets/secrets.ideapad.env` for `deploy-ideapad.sh`); `SMTP_USER`, `SMTP_PASS` must be there. Deploy.
2. `sudo env KUBECONFIG=/etc/rancher/k3s/k3s.yaml ALERTMANAGER=1 bash scripts/setup-monitoring.sh`
3. Test: `kubectl -n monitoring exec <alertmanager pod> -c alertmanager -- amtool alert add alertname=Test severity=critical --alertmanager.url=http://localhost:9093`

Step 2 adds an Alertmanager pod and copies the mail account into Secrets in `monitoring`; later runs refresh them. Off again:
delete Secret `alertmanager-mindforge` and set `alertmanager.enabled=false` on the `kps` release.
Email only; grouped by `alertname,namespace`; critical repeats hourly, others every 4 h; `Watchdog` and info alerts dropped.
Critical mutes the same warning, `BackendDown` mutes its symptoms, `NodeDiskPressure` mutes disk and backend alerts.

## BackendDown
Prometheus cannot scrape `/metrics`. `kubectl -n mindforge get pods,events`; `kubectl -n mindforge logs deploy/backend --previous`.
Usual causes: crash loop after a deploy (`helm rollback mindforge -n mindforge`), wrong `METRICS_TOKEN`.

## BackendNotReady
`/ready` pings Postgres. Check the database (`kubectl -n mindforge get pods`, connection budget in
[database-scaling.md](../database-scaling.md)); the pod stays out of the Service until it passes.

## High5xxRate
`kubectl -n mindforge logs deploy/backend | grep '"status":5'`, group by route. Suspect a recent deploy first:
`helm rollback mindforge -n mindforge`.

## HighLatencyP95
Find the slow route in `mindforge_http_request_duration_seconds`, then the query in `pg_stat_statements`
([database-scaling.md](../database-scaling.md)). Check pool wait and node CPU.

## DBPoolNearlyExhausted
Fires above 20 connections (80% of default `pool_max_conns` 25; change the rule with the pool size). Look for a leaked or long
query in `pg_stat_activity`, then raise `pool_max_conns` within the Postgres budget or add PgBouncer
([database-scaling.md](../database-scaling.md)).

## JobsFailing
`/platform/jobs`, filter by the handler in the alert, read the latest dead run's error, fix, retry ([ops-alerts.md](../ops-alerts.md)).

## JobQueueStalled
A due job has waited over 15 min. `kubectl -n mindforge logs deploy/backend | grep jobs`, `/platform/jobs?status=running` for
runs that never end, then Postgres locks. Restarting the backend: jobs of a stopped worker are requeued or reclaimed.

## CertificateExpiringSoon
`kubectl get certificate -A`, `kubectl describe certificate <name>`; check the ClusterIssuer and DNS-01 or the tunnel path.
Renewal starts 30 days out, so under 14 days means it is failing. The rule needs cert-manager metrics scraped
(`pod-monitors.yaml` does not add that target).
