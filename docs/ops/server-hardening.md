# Server hardening: network rules, encrypted data stores, separate database users

Three protections for the cluster, each rehearsed on [staging](staging.md) and reversible. `values-ideapad.yaml` has TLS-only
and default-deny on.

## Where it lives

| Protection | Stops | Where |
|---|---|---|
| Closed network | other apps on the cluster reaching our pods | `networkPolicy.defaultDeny` |
| Encrypted data stores | reading passwords or data off the pod network | `datastoreTLS`, `scripts/harden-datastores.sh <env> tls` |
| Separate database users | an app bug dropping tables or acting as superuser | `scripts/harden-datastores.sh <env> users` |

| DB user | Used by | Rights |
|---|---|---|
| `mindforge` (owner) | migration step of a deploy (`MIGRATE_DATABASE_URL`), backups | everything |
| `mindforge_app` | running backend | read and write rows; no schema or `schema_migrations` changes |
| `labproxy` | lab relay | reads four lab tables, updates one timestamp |

## Steps
Turn them on (new cluster). One change per deploy: the Secret is not part of the Helm release, so a rolled-back release
would read the new Secret. "deploy" is `bash scripts/deploy-by-hand.sh` (backup and staging check included).

1. In `values-ideapad.yaml` set `datastoreTLS.enabled: true`, `plaintext: true`, `networkPolicy.defaultDeny.enabled: true`.
   Deploy. Both stores answer encrypted and plain.
2. On the ideapad, in the deploy checkout, then deploy:
   ```bash
   bash scripts/harden-datastores.sh ideapad users
   bash scripts/harden-datastores.sh ideapad tls
   ```
   They create the two users and rewrite `k8s/secrets.ideapad.env` (old file kept beside it). `tls` only after step 1 is live.
3. Set `datastoreTLS.plaintext: false`, deploy.

Change the `mindforge_app` or `labproxy` password: put the owner's URL back in `DATABASE_URL` (or `LABPROXY_DB_URL`), run
`users` again (new password for a user whose URL is absent), deploy straight after. Between the two the running app cannot
open new connections, so do it at a quiet time.

## Check
```bash
kubectl -n mindforge exec -i postgres-0 -- sh -c 'psql -U $POSTGRES_USER -d mindforge' <<'SQL'
SELECT a.usename, s.ssl, count(*) FROM pg_stat_ssl s JOIN pg_stat_activity a USING (pid)
WHERE a.client_addr IS NOT NULL GROUP BY 1, 2;
SQL
```
Expect only `mindforge_app` and `labproxy`, both `ssl = t`.
On staging: `bash scripts/staging.sh up`, `bash scripts/staging.sh test`, then
`kubectl -n mindforge-stage exec deploy/redis -- stat -c %U /proc/1` prints `redis` (same for `postgres-0`, `postgres`).

## Undo

| Step | How |
|---|---|
| 3 | `datastoreTLS.plaintext: true`, deploy |
| 2 | copy `k8s/secrets.ideapad.before-users-<time>.env` over `k8s/secrets.ideapad.env`, deploy. The users can stay |
| 1 | only after 2 is undone: set the values back to `false`, deploy |

## Rules
- New tables get `mindforge_app` rights from the owner's default privileges; a migration that must hide a table revokes them
  in the same file. Row security hides other organizations' rows on many tables
  ([tenant-row-security.md](../core/tenant-row-security.md)).
- Certificates come from a private cert-manager CA in the namespace (ten years). Restart Postgres and Redis after replacing
  one. Go services trust it through `SSL_CERT_DIR`.
- `127.0.0.1` inside the Postgres pod needs no password (backups and `kubectl port-forward` rely on it).
- `k8s/secrets.*.env` are never committed.

## Pod rights
Every chart container has CPU and memory limits. "none" = all capabilities dropped, no privilege gain, default seccomp.

| Pod | Runs as | Rights | Cluster token |
|---|---|---|---|
| backend, its migration step | non-root, read-only files | none | yes (starts lab pods) |
| frontend | non-root (1001) | none | no |
| labproxy | non-root (10001), read-only files | none | no |
| postgres, redis | root start, fixes data folder owner, switches user | only what that step needs | no |
| piston | [labs.md](../labs/labs.md), "Piston sandbox" | none on the host (sysbox); host root in the chart default | no |
| piston's language installer | non-root, read-only files | none | no |
| rustfs | non-root (10001), read-only files | none | no |
| minio (off on the live site) | root | container defaults | yes |

## Limits and open problems
Each needs a test first:
- Frontend cannot run with a read-only filesystem yet (`.next/cache`, temp files need writable folders).
- Frontend receives the whole Secret (database URL, signing keys); it should get only what it reads, as labproxy does.
- Postgres without the root start works for an existing volume only.
