# Contributing

MindForge is proprietary ([LICENSE](LICENSE)), so **pull requests from outside the project are not accepted**. CI does not run on forks.

Bug reports and ideas are welcome: [open an issue](https://github.com/nayanjaiswal1/sadhaklab/issues/new/choose). For a security problem, follow [SECURITY.md](SECURITY.md) instead.

The rest of this page is for people with write access.

## Making a change

1. Set up your machine: [README.md](README.md#development).
2. Branch from `master`. Keep the branch short-lived and about one thing.
3. Read the rules: [CLAUDE.md](CLAUDE.md) for all code, [frontend/CLAUDE.md](frontend/CLAUDE.md) for the frontend, [docs/migrations.md](docs/migrations.md) for the database.
4. Update the docs in the same pull request. Code has no comments here: the reasons go in `docs/` or [docs/code-notes/](docs/code-notes/README.md).
5. Run the checks below, then open a pull request.

## Checks

| Changed | Run |
|---|---|
| Backend | `cd backend && go vet ./...`, then `make test-backend` |
| Frontend | `cd frontend && bun run type-check && bun run lint && bun run test` |
| Routes, files or exports | `make code-index`, and commit the result |
| Scripts, chart or deploy files | `bash scripts/check-deploy-config.sh` |
| `e2e/` | `cd e2e && npm run check` |

Backend tests read the private content, so run `bash scripts/content-sync.sh` first.

## Pull request titles

Pull requests are squash-merged, so the title becomes the commit and the changelog line. It must be a [Conventional Commit](https://www.conventionalcommits.org), and CI checks it:

| Title | Release |
|---|---|
| `fix(labs): reconnect the terminal after sleep` | patch |
| `feat(courses): add lesson notes` | minor |
| `feat(api)!: rename the progress endpoint` | minor while the version is `0.x` |
| `docs:`, `chore:`, `ci:`, `test:`, `refactor:` | none on their own |

Never edit `CHANGELOG.md` or version numbers by hand; release-please does it ([docs/release.md](docs/release.md)).
