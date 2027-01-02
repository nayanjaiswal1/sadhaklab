# Backups, restore drills and disaster recovery

Two setups: production is the k3s box (`values-ideapad.yaml`, sadhaklab.in); the Docker Compose stack
(`docker-compose.prod.yml`) has its own scripts.

## Where it lives

- k3s: `scripts/backup-db.sh`, `restore-k8s.sh`, `restore-drill-k8s.sh`, `lib-backup-k8s.sh`; timers in `deploy/host/`.
- Compose: `scripts/backup-prod.sh`, `restore-prod.sh`, `restore-drill.sh`, `lib-backup.sh`;
  `make prod-backup`, `prod-backup-full`, `prod-restore ts=...`, `prod-restore-drill`.
- Every run is recorded in `backup_runs` (shown on `/platform`).

## k3s production

| What | Where | When |
|---|---|---|
| Dump (gzip, optional age) `backup-db.sh` | `~/mindforge-db-backups/pg-<ts>.sql.gz`, newest 7 | `mindforge-db-backup.timer` 02:30 daily, and deploy scripts before migrating |
| Drill `restore-drill-k8s.sh` | restores newest dump into `mindforge_drill` on `postgres-0`, compares `DRILL_TABLES`, drops it | `mindforge-db-restore-drill.timer` Sun 03:30 |

- Install with `sudo bash deploy/host/install.sh`; it copies the scripts to `/usr/local/lib/mindforge`, so run it again
  after changing one. An encrypted dump (`BACKUP_AGE_RECIPIENT`) needs `BACKUP_AGE_IDENTITY` for the drill.
- **These dumps stay on the same machine**: they undo a bad migration or reset, not the loss of the box.
- Off-site: the ideapad crontab runs `~/db-backup.sh` at 04:30 (source `bin/db-backup.sh`, private `ideapad-config`
  repo): encrypted restic snapshots of the `mindforge`, `fms`, `shiplog` databases and object storage to the Oracle server over SFTP; keeps
  7 daily, 4 weekly, 6 monthly. A good run logs `done fail=0` in `~/.cache/db-backup.log`.
- Object storage must be read from the store the site uses, folder `/data` of pod `rustfs-0`
  ([object-storage.md](object-storage.md)). Nothing in this repo backs up files on k3s: the off-site job is the only copy.
- **Keep a second copy of `~/.config/restic-pass` off the ideapad: without it the off-site snapshots cannot be opened.**

### Restore (k3s)

```
bash scripts/restore-k8s.sh mindforge latest                 # newest file in ~/mindforge-db-backups
bash scripts/restore-k8s.sh mindforge <file.sql.gz[.age]>    # .age needs BACKUP_AGE_IDENTITY
# off-site snapshot to a file the script takes:
restic -r sftp:<oracle>:/home/ubuntu/restic-ideapad dump --tag db,mindforge latest mindforge.sql | gzip > mindforge.sql.gz
```

What it does, in order:

1. Checks that the dump can be read to its last line, shows cluster, namespace, database and dump, and waits for
   `mindforge/<database>` to be typed.
2. Loads the dump into a new database beside the live one. The site is still up; a dump that fails ends here.
3. Saves the list of erased accounts (`server erased-ids`) as `erased-<time>.ids` beside the dumps.
4. Stops labproxy, frontend and backend, and takes a fresh dump with `backup-db.sh`.
5. Swaps the two databases by name. Everything written after the dump is gone from the site, but stays in
   `<database>_before_<time>`.
6. Starts the backend (its `migrate` step brings the schema up to date), erases the listed accounts again
   (`server reerase`), then starts frontend and labproxy.

- A failure before step 5 starts the app again on the unchanged data. After step 5 the script prints what is left to do.
- To go back, run it again with the dump from step 4.
- It needs free disk for a second copy of the database. Drop `<database>_before_<time>` with the printed command when the
  site is checked.
- If the backend cannot run, set `ERASURE_LEDGER=<file of ids>` (`/dev/null` when nobody was erased); otherwise it stops.
- It restores the database only. Files are in the off-site snapshots: restore them to `/data` of `rustfs-0` while it is
  stopped.

## Compose stack

- Each run writes `backups/<ts>_<full|incremental>/`: `postgres.dump.age` (always full), `minio.tar.gz.age`
  (incremental, full weekly), `caddy.tar.gz.age` (TLS keys), `erased_ids.age`. All age-encrypted to
  `BACKUP_AGE_RECIPIENT`; the private key never lives on the host. `BACKUP_OFFSITE_DEST` (rsync) copies it off host.
- Keeps `BACKUP_RETENTION_DAYS` (14) on host and never prunes the live chain. Longer tiers (weekly 8 weeks, monthly 12
  months) are the off-site destination's job.
- Cron, from the checkout: `15 2 * * * make prod-backup`, `45 3 * * 0 make prod-restore-drill`.
- The drill restores into `mindforge_drill`, checks `DRILL_TABLES` (`users organizations org_members`) are non-empty
  where production is and that ledger accounts are erased in the dump. Production is untouched.
- Failed backup, restore and drill scripts post to `BACKUP_ALERT_WEBHOOK`.

## Monitoring

- `backup_last_success_timestamp_seconds{kind="backup"|"drill"}` on `/metrics` (0 when none). No Prometheus rule for it
  ships in the repo.
- Cron `ops.health` alerts super admins when no good backup exists within `OPS_BACKUP_STALE_HOURS` (0 = off, example
  file sets 26) or the latest drill failed ([ops-alerts.md](ops-alerts.md)).

## Objectives

RPO 24 h (daily dump), RTO 1 h (rehearsed by the drill).

## Rules: erased users after a restore

- A restore brings back accounts erased after the backup. On k3s `restore-k8s.sh` replays them from the
  live database. `restore-prod.sh` unions the live ledger, the backup's ledger
  and optional `ERASURE_LEDGER=<file>`, then runs `server reerase`.
- If the host is lost, erasures newer than the latest ledger are unknown: keep a recent `backups/.state/erased_ids` off
  host and re-run privacy requests from support records for the gap.

## When (Compose runbooks)

Declare the incident, announce a write freeze, note the time.

## Steps

Accidental delete or bad deploy:

1. `docker compose --env-file .env.prod -f docker-compose.prod.yml stop backend`
2. `make prod-backup-full` first, so the damaged state is recoverable.
3. Few rows: decrypt the dump (`age -d`), `pg_restore` into a scratch database by hand, copy rows back with SQL,
   restart the backend.
4. Broad damage: `make prod-restore ts=<last good timestamp>` (overwrites database, files and TLS state).

Corruption (disk, Postgres, MinIO):

1. Stop the stack; preserve the volume: `docker run --rm -v <vol>:/d alpine tar czf - /d > <vol>.tgz`
2. Replace the disk or volume, then `make prod-restore ts=latest`; if that dump is corrupt use the previous timestamp.

Host or region loss:

1. New host with Docker, age and the checkout; restore `.env.prod` from the secrets store.
2. Pull `backups/` from `BACKUP_OFFSITE_DEST`; set `BACKUP_AGE_IDENTITY`.
3. `docker compose --env-file .env.prod -f docker-compose.prod.yml up -d postgres minio`, then
   `ERASURE_LEDGER=<newest ledger> bash scripts/restore-prod.sh latest --yes`
4. Point DNS (Cloudflare tunnel or A record) at it. Up to one backup interval of data is lost.

## Check

`/health` on the backend is healthy; sign in, open a course, upload and read back a file; no `ops.health` alert after an
hour; `make prod-backup` to start a fresh chain.

## Limits and open problems

- k3s dumps carry no erasure ledger. When the live database is lost, erasures newer than the dump are unknown: keep a copy
  of `server erased-ids` off the host and pass it as `ERASURE_LEDGER`.
- The weekly drill covers the database, not the files in object storage.

## Not built

WAL archiving / PITR (pgBackRest or wal-g, or managed Postgres) for a 5 min RPO; multi-region backup copies.
