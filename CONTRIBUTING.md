# Contributing

MindForge is proprietary ([LICENSE](LICENSE)): **pull requests from outside the project are not accepted**, and CI does not
run on forks. Bug reports and ideas: [open an issue](https://github.com/nayanjaiswal1/sadhaklab/issues/new/choose).
Security problems: [SECURITY.md](SECURITY.md).

The rest is for people and agents with write access. Setup: [README.md](README.md#development). Code rules:
[CLAUDE.md](CLAUDE.md).

## Making a change

1. Branch from `master`; short-lived, one topic.
2. Update the docs and code notes in the same pull request.
3. Run the checks for what you changed.

| Changed | Run |
|---|---|
| Backend | `cd backend && go vet ./...`, then `make test-backend` (needs `bash scripts/content-sync.sh` first) |
| Backend, code removed | `bash scripts/check-deadcode.sh` |
| Frontend | `cd frontend && bun run type-check && bun run lint && bun run test` |
| Routes, files, exports, env vars | `make code-index`, and commit the result |
| Migrations | rules in [docs/dev/migrations.md](docs/dev/migrations.md) |
| Scripts, chart or deploy files | `bash scripts/check-deploy-config.sh` |
| `e2e/` | `cd e2e && npm run check` |

## Pull request titles

Squash-merged, so the title becomes the commit and the changelog line. CI requires a
[Conventional Commit](https://www.conventionalcommits.org):

| Title | Release |
|---|---|
| `fix(labs): reconnect the terminal after sleep` | patch |
| `feat(courses): add lesson notes` | minor |
| `feat(api)!: rename the progress endpoint` | minor while the version is `0.x` |
| `docs:`, `chore:`, `ci:`, `test:`, `refactor:` | none on their own |

Never edit `CHANGELOG.md` or version numbers by hand; release-please does it ([docs/ops/release.md](docs/ops/release.md)).
