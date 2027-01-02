# MindForge

Multi-tenant learning platform (the live product is SadhakLab, sadhaklab.in). Go + Chi v5 + pgx/v5 (`backend/`),
Next.js + React 19 + Tailwind v4 (`frontend/`), PostgreSQL, Redis.

## Find things

- Code: [docs/index/README.md](docs/index/README.md) first, then grep `docs/index/backend.md` (routes, files, tables),
  `frontend.md` (pages, components, exports) or `env.md`. Do not crawl the tree.
- Feature, operations and dev docs: [docs/README.md](docs/README.md). Read on demand.
- Why code is the way it is: [docs/code-notes/](docs/code-notes/README.md). Env var meaning and traps: [ENV_VARS.md](ENV_VARS.md).
- Frontend rules: [frontend/CLAUDE.md](frontend/CLAUDE.md). Migrations: [docs/dev/migrations.md](docs/dev/migrations.md).
- Course content: `content/bundles/<slug>/`, private and git-ignored, fetched by `bash scripts/content-sync.sh`
  ([content-repo.md](docs/content/content-repo.md)); built and published with `mf`; skill `create-course`.
- Which model for which task: [docs/dev/model-routing.md](docs/dev/model-routing.md).

## Run and check

- Dev: `make dev-k3s`. Checks per area, and PR titles: [CONTRIBUTING.md](CONTRIBUTING.md).
- After each Write/Edit, `.claude/hooks/post-edit.sh` runs in the background: `go vet` on the edited packages, or `tsc` and
  `vp lint` on the edited files, then refreshes `docs/index/`. Fix what it reports before the next file. Edits made through
  a shell skip it: run the checks and `make code-index` yourself (CI fails on a stale index).
- Before work: `git status`, `gh run list -L 3`. CI uses GitHub-hosted runners (repo variable `CI_RUNS_ON`).
- Deploy: a merge deploys nothing. By hand on the ideapad, `bash scripts/deploy-by-hand.sh` from a clean checkout of the
  merged commit ([docs/ops/release.md](docs/ops/release.md)). There is no Jenkins.

## Coding rules (non-negotiable)

1. DRY: shared logic (responses, role checks, AI calls) in one place. Search for a helper first; delete what you replace.
2. Wrap errors: `fmt.Errorf("context: %w", err)`.
3. Validate inputs at the boundary, before DB or AI calls.
4. AI is called once: check the DB first, return the cached result.
5. Every protected route: `authz.RequirePermission(...)` or `RequireAnyPermission(...)`. Tenant-scope every query.
6. Multi-table writes go in one transaction.
7. No streaming unless explicitly needed. Paginate lists; return `[]`, not `null`.
8. Track multi-phase work with `TaskCreate`/`TaskUpdate`.
9. Check permission codes only (nav items, route guards, handlers), never `org_members.role` strings. A nav item without
   `requiredPermission` needs a `publicReason` (`frontend/lib/nav.test.ts` enforces it).
10. Tests only for logic that can break: rules, date/schedule math, state machines, DB invariants, authz. Grep for existing
    coverage first; one test per behaviour; no trivial, duplicate or markup-snapshot tests.
11. User-driven writes (toggles, checkboxes, settings) are debounced and batched into one request with optimistic UI,
    never one request per click; the batch is one transaction.
12. Preferences (view, grouping, anything to remember) live on the account (backend), not only in `localStorage`;
    precedence URL, then saved, then default.
13. Generic code (HTTP helpers, middleware, crypto, pagination, auth/session, UI primitives) lives in the shared kit: fix or
    add it there, release, bump ([docs/dev/shared-kit.md](docs/dev/shared-kit.md)).
14. No comments in any source, script, config, stylesheet or SQL fixture (no `TODO`, `FIXME`, `HACK` either). Only tool
    directives stay: shebang, `//go:`, `//nolint`, `eslint-`/`oxlint-disable`, `@ts-`, `shellcheck`, Dockerfile `syntax`,
    version tags after pinned action SHAs, licence headers. Never edit applied migrations or vendored files, not even for this.
15. What an agent cannot work out from the code (reason, trap, ordering or locking rule, external quirk, security reason)
    goes in the feature doc or `docs/code-notes/` (`ops.md` for scripts, CI, Docker and Kubernetes), nothing else.
    Change code, update its note in the same PR.

## Production-ready from day one

No phases, no "fix later". If the proper implementation takes longer, do it anyway. Asked for a bypass or workaround:
refuse and implement it correctly; if unclear, ask. Wire external dependencies (Redis, SMTP) now. Banned:

- Stub or placeholder logic, `panic("not implemented")`, commented-out code, unwired feature-flag branches
- Dev-only bypass (`if isDev { skip auth }`), hardcoded fallback secrets (`"change_me"`)
- `sync.Map` for shared state: use Redis, it breaks at 2 replicas

A deliberate shipped simplification gets a `ponytail:` note in `docs/code-notes/` naming its ceiling. A route intentionally
absent until it ships is noted in the feature doc.

## Homelab

- Never delete data, rename domains or DNS, drop databases or change secrets without asking first.
- Object storage is RustFS (`rustfs/rustfs`): never use, pull or research MinIO images or binaries. The `MINIO_*` env vars
  are only old names; point them at RustFS.
- Extend what exists before adding a feature: diary, mistakes, SRS review cards, path `revision_intervals`.
- Apps: SadhakLab (learning), Vitta (finance), Smriti (notes, vault repo `ai-memory`), Setu (clipboard sync, repo
  `clipsync`), Karya (to-dos, a checklist in the Smriti vault). Each MCP connector holds only its own data; never mix them.
- Hosts: k3s on the ideapad runs the apps. Oracle free server (`ssh oracle`, 1 GB RAM): dev/test containers (`stack-*`:
  Postgres, Redis, RustFS) and scheduled jobs only, no apps, no CI runner; scripts in `ideapad-config/oracle/`.
