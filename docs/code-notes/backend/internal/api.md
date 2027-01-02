# backend/internal/api

## me.go

### `meHandler`

`GET /api/me?include=...` re-dispatches the existing endpoints in-process, so each part keeps its own middleware.
A part that does not return 200 is omitted and the frontend falls back; an unknown include is 422.

### `dispatchGet`

Must clear chi's route context: `ServeHTTP` reuses one found in ctx and would dispatch back to `/api/me`.

## platform_guards_db_test.go

### `TestPlatformTierGuards`

Platform staff get no tenant content access: a `platform_admin` with no org is denied every org-scoped route.

## ready.go

### `readyHandler`

503 when the database ping fails. Redis is left out on purpose: with one replica a Redis blip would take the site
down.

## router.go

### `NewRouter`

- No global `chimiddleware.Timeout`: it force-writes 504 and cuts the lab readiness SSE stream. Slow operations
  carry their own context timeouts.
- Public per-IP rate limits share one budget per bucket so varying a path token cannot dodge them; most specific
  prefix first. Webhooks are excluded (authenticated by signature).
- The gateway forwards only `/api`, `/oauth`, `/.well-known`, `/mcp` to the backend, so externally reachable
  health and version endpoints live under `/api`; bare `/health` is for k8s probes.
- `/metrics` needs the `METRICS_TOKEN` bearer outside local dev (on some hosts the container is public).
- `/api/auth/refresh` and `/logout` need CSRF but sit outside `RequireAuth`: they must work with an expired access
  token.
- Package wiring order is dependency-driven (for example mentoring before courses, sessions before mentoring);
  late-bound hooks (`SetWorkItemLinker`, wiki to workspace doc-gate) are wired here to avoid import cycles.
- Group-scoped module routes are flat paths; `r.Route` on that prefix would panic against the core groups routes
  (see `assessment.RegisterRoutes`).
- Unknown `/api` routes answer JSON 404 (`httputil.NotFound`).
- `/accounts/device` works signed out; with a session it marks that account `current`.
