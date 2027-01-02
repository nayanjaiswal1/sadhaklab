# Make targets

Full list in `Makefile` at the repo root.

| Target | Does |
|---|---|
| `dev` / `dev-up` / `dev-down` | Start (fg / bg) / stop dev containers |
| `dev-k3s` | Dev against the k3s box ([docs/dev/dev-box-runbook.md](dev-box-runbook.md)) |
| `dev-reset` | **Destroys dev data**: wipe volumes, start, migrate, seed, courses |
| `migrate` / `migrate-create name=x` / `seed` / `seed-courses` | DB migrations, fixtures, course bundles |
| `backend` / `frontend` | Run Go server / Next.js dev server |
| `test-backend` / `lint-frontend` | `go test ./...` / `bun run lint:strict` |
| `build-backend` / `build-frontend` / `docker-build` | Builds |
| `code-index` | Regenerate `docs/index/` (code map: routes, pages, files, exports); CI fails when it is stale |
| `logs` / `psql` / `redis-cli` | Dev helpers |
| `prod-deploy` / `prod-update` / `prod-down` / `prod-logs` | Single-server prod |
| `prod-backup` / `prod-backup-full` / `prod-restore ts=...` / `prod-restore-drill` / `prod-migrate` | Prod data ops ([docs/ops/backup-dr.md](../ops/backup-dr.md)) |
