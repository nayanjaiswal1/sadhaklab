# Private content repo

Course content, lab images and cheat data live in the private repo
[`nayanjaiswal1/lms-content`](https://github.com/nayanjaiswal1/lms-content). This repo is public so CI runs on free runners.

## Where it lives

| Path (same in both repos) | What |
| --- | --- |
| `content/` | course bundles, lab blocks, `baseline-ids.json` |
| `lab-images/` | lab sandbox images |
| `backend/db/fixtures/lab-blocks.generated.sql` | generated from the blocks; carries every fix and cheat overlay |
| `scripts/cheats/` | cheat data for the 100-days labs |

They are git-ignored here. `bash scripts/content-sync.sh` copies them in.

## Rules

- **Never edit these paths in this checkout.** The sync deletes and replaces them, so the edit is lost.
- Run the sync before anything that reads them: backend tests, `mf`, `coursegen`, `ci-bundle-verify.sh`, `push-lab-images.sh`,
  `db-seed-courses.sh`, and every backend image build. The image embeds `lab-blocks.generated.sql` (`go:embed` in
  `db/seed.go`); nothing else of the content is in an image.
- Content committed here before the split is still in this repo's public history. The split protects only later changes.

## Steps

| Where | How |
| --- | --- |
| GitHub Actions | `./.github/actions/content-sync` after checkout, with the secret `LMS_CONTENT_DEPLOY_KEY` (also a Dependabot secret) |
| Laptop or ideapad | `bash scripts/content-sync.sh` with your GitHub login, `LMS_CONTENT_KEY_FILE=<deploy key>`, or `LMS_CONTENT_LOCAL=<lms-content checkout>` to copy a working tree |
| Another content branch | `LMS_CONTENT_REF=<branch>` (action input `ref`), for a change here that needs a content change there |

**Change content:** open a PR in lms-content. Run `LMS_DIR=<this checkout> bash ci/lint-lab-blocks.sh <base>` there by hand for
the version lint; the drift and bundle tests run in this repo's CI. After a block change, regenerate the fixture: sync here,
`cd backend && go run ./cmd/coursegen blocks sync --no-upload`, then copy the fixture to lms-content. If code must change too,
merge lms-content first.

## Editing in the browser (Course Studio)

Run `scripts/course-studio.bat`, or `cd frontend && bun run studio`, and open http://localhost:4600. It needs only bun and
`frontend/node_modules`. Code: `frontend/tools/course-studio/`.

- It edits the lms-content checkout next to this repo (`../lms-content/content/bundles`), never the synced copy here.
  `COURSES_DIR` and `STUDIO_PORT` override the folder and the port.
- The server listens on 127.0.0.1 only, because it has no login.
- Lessons use the app's own parser (`lib/courses/markdown.ts`), so a lesson that breaks there shows its error here. Labs and
  code do not run.
- A save is refused if the file changed on disk after it was opened.
- "Check course" runs `mf build` and needs Go. Committing and publishing are separate steps.

## Publishing to the ideapad

`scripts/content-release.sh` runs after a deploy, and `mindforge-content-release.timer` retries it every hour.

- It does nothing until `~/mindforge-state/content-publish.enabled` exists and the read-only deploy key is at
  `~/mindforge-secrets/lms-content.key`, and only when the running version is the checked-out release.
- It syncs, rehearses with `DRY_RUN=1`, runs `content-publish.sh` (which fails without a passing bundle verify), then
  `mf drift --db`.
- It records `<version> <lms-content head>` in `~/mindforge-state/content-published`, so it publishes once per release and
  content change.
