<div align="center">

<img src="frontend/public/icons/icon-192.png" alt="" width="88" height="88">

# MindForge

**Learn it. Build it. Keep it.**

Courses, real browser labs, coding practice and spaced-repetition revision in one place.

[![CI](https://github.com/nayanjaiswal1/sadhaklab/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/nayanjaiswal1/sadhaklab/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/nayanjaiswal1/sadhaklab?label=release)](https://github.com/nayanjaiswal1/sadhaklab/releases)
[![Status: beta](https://img.shields.io/badge/status-beta-f59e0b)](docs/ops/release.md)
[![License: proprietary](https://img.shields.io/badge/license-proprietary-b91c1c)](LICENSE)

[**Open the app**](https://sadhaklab.in) · [Documentation](docs/README.md) · [Changelog](CHANGELOG.md) · [Report a security issue](SECURITY.md)

<img src="frontend/public/landing/lesson-desktop.webp" alt="A lesson in MindForge: course outline with readings and labs on the left, the lesson in the middle, progress and notes on the right" width="900">

</div>

> [!IMPORTANT]
> **The source is public to read, not to use.** This is proprietary software: no use, copying or redistribution without written permission. See [LICENSE](LICENSE).

This is the code behind [sadhaklab.in](https://sadhaklab.in). **MindForge** is the product; **SadhakLab** is the site and this repository. Organizations such as colleges, bootcamps and companies each get their own space, and people can also learn on their own.

## What it does

| Area | What you get |
|---|---|
| **Courses** | Lessons, video, quizzes and labs, with sections, versions, bundles, certificates and paid or free enrollment |
| **Labs** | Linux, Docker, Kubernetes and debugging sandboxes in the browser, with a terminal or an editor, checked automatically |
| **Practice** | Coding problems, timed contests, assessments and system design practice |
| **Revision** | Flashcards on a spaced-repetition schedule, a notebook, a learning journal and a log of past mistakes |
| **Teaching** | Groups, assignments, homework, mentoring, session booking and course analytics |
| **Organizations** | Separate data per organization, permission-based roles, single sign-on (OpenID Connect, SAML), SCIM, webhooks and audit logs |
| **AI** | Hints, feedback and course drafts, plus an [MCP connector](docs/integrations/ai-connector.md) for a learner's own assistant |

## How it fits together

```mermaid
flowchart LR
    U([Browser]) --> G[Gateway]
    G --> F[Frontend<br/>Next.js]
    G --> B[Backend API<br/>Go]
    G --> L[labproxy<br/>terminal and preview relay]
    F --> B
    B --> P[(PostgreSQL)]
    B --> R[(Redis)]
    B --> S[(Object storage<br/>S3 API)]
    B --> X[Piston<br/>runs code snippets]
    B -->|starts| K[Lab sandboxes]
    L --> K
```

| Layer | Built with |
|---|---|
| Backend | Go 1.27, Chi v5, pgx v5 |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS v4, shadcn/ui |
| Data | PostgreSQL 16, Redis 7, RustFS (S3-compatible object storage) |
| Running it | Kubernetes (k3s) with a Helm chart, Cloudflare Tunnel, Prometheus and Grafana |

## Development

These steps are for people who have been given access. A build also needs two private repositories: [`kit`](docs/dev/shared-kit.md) (shared code) and [`lms-content`](docs/content/content-repo.md) (courses, labs and lab images).

**You need** Go 1.27.5+, Bun 1.3.14, Node.js 26, Docker, and a Linux machine running k3s.

```bash
git clone https://github.com/nayanjaiswal1/sadhaklab.git && cd sadhaklab
bash scripts/content-sync.sh          # fetch the private course content

cp .env.example .env                  # then fill in the values marked Required
cp backend/.env.example backend/.env

bash scripts/setup-dev-box.sh         # once: tools, dev database, local settings
make dev-k3s                          # backend and frontend with live reload
```

Open <http://localhost:3000>. The API listens on port 8090. If something does not start, the [dev box runbook](docs/dev/dev-box-runbook.md) lists the known problems and fixes.

The development seed creates `admin@`, `orgadmin@`, `instructor@`, `mentor@` and `student@sadhaklab.in`, all with the password `Admin123!`. They are for local databases only; production does not load the seed.

<details>
<summary><b>Without a cluster: Docker Compose</b></summary>

<br>

Compose publishes one port: everything is served by Caddy at <http://localhost>.

```bash
docker network create mindforge-labs
docker network create mindforge-labs-dind
cp frontend/.env.example frontend/.env.local
make dev
```

- Containers cannot reach `localhost` on your machine. In `.env`, use the hosts `postgres` and `redis` in `DATABASE_URL` and `REDIS_URL`, or point them at remote servers.
- The frontend image needs the `kit` deploy key at `~/.ssh/kit_deploy_key`, or set `KIT_DEPLOY_KEY_FILE`.

</details>

### Everyday commands

| Command | Does |
|---|---|
| `make test-backend` | Go tests |
| `cd frontend && bun run test` | Frontend unit tests |
| `cd frontend && bun run type-check && bun run lint` | Types and lint |
| `make migrate-create name=add_something` | New database migration ([rules](docs/dev/migrations.md)) |
| `make code-index` | Refresh the code map in `docs/index/`; CI fails when it is out of date |

All targets: [docs/dev/make-targets.md](docs/dev/make-targets.md). Browser tests: [e2e/README.md](e2e/README.md).

## Repository layout

```text
backend/     Go API and tools: cmd/ (server, labproxy, labagent, mf, coursegen), internal/<domain>, db/
frontend/    Next.js app: app/, components/, lib/, hooks/
e2e/         Playwright browser tests and a k6 load test
k8s/         Helm chart, custom images, local cluster setup
deploy/      systemd units and host setup for the server
grafana/     Dashboards and provisioning
scripts/     Setup, deploy, backup, content and CI scripts
docs/        Design docs, runbooks and the generated code index
```

`content/` and `lab-images/` appear after `scripts/content-sync.sh`. They are private and git-ignored.

## Where to look next

| I want to | Read |
|---|---|
| Find where something lives in the code | [Code index](docs/index/README.md) |
| Understand a feature | [Docs index](docs/README.md) |
| Configure it | [ENV_VARS.md](ENV_VARS.md) |
| Release, deploy or roll back | [Releases](docs/ops/release.md), [Kubernetes](docs/ops/deploy-kubernetes.md), [single server](docs/ops/deploy-single-server.md) |
| Restore data | [Backups and recovery](docs/ops/backup-dr.md) |
| Write or publish a course | [Content pipeline](docs/content/content-pipeline.md) |
| Change the code | [CONTRIBUTING.md](CONTRIBUTING.md), [CLAUDE.md](CLAUDE.md) |

## License

Copyright © 2026 nayanjaiswal1. All rights reserved. Being able to read this repository does not grant permission to use it. See [LICENSE](LICENSE). Third-party components keep their own licenses.
