# Runbook: node disk pressure (`/` full, pods down)

Single-node k3s on the ideapad.

## When
`/` passes the kubelet eviction line: the node gets the `node.kubernetes.io/disk-pressure` taint, new pods stay `Pending`
("untolerated taint") and image GC may remove images the next restart needs. Alerts `NodeDiskUsageHigh` (80%),
`NodeDiskUsageCritical` (90%), `NodeDiskPressure`; they are mailed only if alert mail is on ([alerts.md](alerts.md)),
otherwise visible in Prometheus and Grafana.

Never, on this host:
- `docker image prune -a` or `docker system prune -a`: lab images (`mindforge/lab-*`) are verification state; a rebuilt image
  has a new id and every lab is verified again (hours). Trimming build cache below the lab layers does the same.
- `docker volume prune -a`: it would remove named volumes (`backup_postgres_data`, `ollama`, `mindforge-registry-data`).
- Add another Docker prune timer: a hand-installed `disk-guard.timer` ran `image prune -a` and was disabled.

## Steps
Diagnose:

```bash
df -h /
kubectl describe node ideapad | grep -A3 -E 'Taints|DiskPressure'
kubectl get pods -A | grep -v -E 'Running|Completed'
sudo docker system df
journalctl -u mindforge-docker-prune.service -u mindforge-docker-prune-disk.service --since '1 week ago'
```

Past causes: dangling anonymous volumes from lab sandboxes, Docker build cache.

1. Free space (anonymous volumes, build cache capped at 30 GB, dangling images):
   ```bash
   sudo systemctl start mindforge-docker-prune.service     # or: sudo /usr/local/sbin/mindforge-docker-prune.sh
   df -h /                                                 # target: below 80%
   ```
   Still high: `bash scripts/prune-host.sh` (dry run), then `bash scripts/prune-host.sh --apply` (unused images older than
   72 h except lab images, tool caches, journal).
2. The kubelet clears the taint about a minute after `/` is below the line: `kubectl describe node ideapad | grep Taints`
   shows `<none>`.
3. `Pending` pods then start by themselves: `kubectl get pods -A | grep -v -E 'Running|Completed'`.
4. `ErrImagePull` / `ImagePullBackOff` (image garbage-collected):
   ```bash
   sudo /usr/local/sbin/mindforge-sync-registry.sh                 # re-copies images still on the node
   curl -s localhost:5000/v2/<path>/tags/list                      # is the image in the local registry?
   sudo k3s ctr -n k8s.io images pull --plain-http localhost:5000/<path>:<tag>
   kubectl -n <ns> delete pod <pod>                                # the controller recreates it
   ```
   MinIO, Piston and RustFS: `bash scripts/ensure-infra-images.sh` rebuilds or mirrors them into `localhost:5000` (MinIO has
   no public image any more), then redeploy.

## Check
`kubectl get pods -A`, then the public site and `fms` (the other app on the box).

## Prevention
`sudo bash deploy/host/install.sh` installs, except the cron job:

| What | When | Effect |
|---|---|---|
| `mindforge-docker-prune.timer` | Sun 04:30 | anonymous volumes, build cache above 30 GB, dangling images |
| `mindforge-docker-prune-disk.timer` | every 15 min | same when `/` is above 80%, build cache capped at 10 GB |
| `scripts/prune-host.sh --apply` | root cron, installed copy `/usr/local/bin/mindforge-prune-host.sh` (hourly per the script header; check `sudo crontab -l`) | see step 1 |
| `10-kubelet-gc.yaml` | k3s config | image GC from 75% down to 60% (removes idle lab images not in `labs.prepullImages`), soft eviction at 85%, hard at 92% |
| `mindforge-sync-registry.timer` | every 30 min | every image a pod uses is copied to `localhost:5000` |
| `registries.yaml` mirrors | | containerd pulls docker.io, quay.io, ghcr.io, registry.k8s.io via `localhost:5000` first |

Deploys also run `scripts/disk-guard.sh` (trims volumes and cache above 85%, stops the deploy if still above).

## Backups on this box
- `mindforge`: `mindforge-db-backup.timer` daily 02:30 (`backup-db.sh`, newest 7 in `~/mindforge-db-backups`);
  `mindforge-db-restore-drill.timer` Sundays 03:30. Rehearse by hand: `bash scripts/restore-drill-k8s.sh`.
- `fms` (not in this repo): CronJob `postgres-backup` daily 03:00, PVC `postgres-backups`, keeps 7. Restore dry run: newest
  `/backup/fms-*.dump` into a throwaway database (`CREATE DATABASE restore_dryrun`,
  `pg_restore --no-owner --exit-on-error`), compare table counts, drop it.
- Object storage is in the daily off-site copy ([backup-dr.md](../backup-dr.md)).
