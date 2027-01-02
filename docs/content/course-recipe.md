# Course recipe

The checklist for writing and releasing a course. Background: [content-pipeline.md](content-pipeline.md). File formats:
`.claude/skills/create-course/SKILL.md`.

## Steps

Run `mf` from `backend/` (`go run ./cmd/mf ...`). Every step must pass before the next.

1. **Layout.** `content/bundles/<slug>/` with `course.yaml`, `modules/NN-<section>/PP-<key>.md|.quiz.yaml`,
   `labs/<key>/{lab.yaml,setup.sh,tasks/,grader/,solution/,files/}` and optional `i18n/`. Every entity has a `stable_key`.
   Never change a published one; rename it through `aliases`.
2. **Build.** `go run ./cmd/mf build --in ../content/bundles/<slug> --out /tmp/mf-out` validates, lints, writes the bundle and
   manifest, and prints the digest.
3. **Verify.** `go run ./cmd/mf verify --in ../content/bundles/<slug> --out /tmp/<slug>.json` (needs Docker and the lab
   images). The solution must pass, and the untouched starter and an empty sandbox must fail, over 3 seeds.
4. **Lint.** `go run ./cmd/mf lint --in ../content/bundles/<slug>`. Add `--tenant` for a tenant upload, or pass the `.tgz`. It
   prints `path: rule: message` and exits non-zero on any finding.
5. **First party:** publish as in [content-pipeline.md](content-pipeline.md), "Publishing", and stop here. **Tenant:** go on.
   The paths below are under `/api/orgs/{id}/content`.
6. **Upload.** `POST /imports` with the `.tgz` (`content.import`). It lints again with the tenant profile and answers
   `invalid_bundle` with the first findings. Then `POST /releases/{releaseID}/verify` and poll until `verified`.
7. **Submit for review.** `POST /releases/{releaseID}/submit`, for a verified release only.
8. **Approve.** Someone with `content.approve` calls `POST /releases/{releaseID}/approve`, or `/reject` with a comment.
9. **Publish.** `PUT /courses/{courseID}/pin` with the release id, or null to follow the newest verified and approved one.

## Rules

- The organization setting `content_approval` is `required` (the default) or `off`. While it is `required`, an unapproved
  release is never served.
- The submitter cannot approve their own release, unless they are the only holder of `content.approve`.
- An approval is tied to the exact digest. Changed content is a new release and needs a new approval
  (`backend/internal/contentrelease/approval.go`).

## Undo

Pin the previous release, or `POST /releases/{releaseID}/yank` with a reason. A yanked release is never served again. Yanking
the active one activates the newest other verified and approved release, or unpublishes the course if there is none. For a
first-party course, publish the previous bundle or yank the release. Running sessions and enrollments keep their rows.

## Lint rules

Code: `backend/internal/contentpipeline/lint`. Fenced and inline code is not scanned for markup. Lab starter files
(`labs/<key>/files/`) and lesson text are not scanned for secrets.

| Rule | Applies to | Rejects |
|---|---|---|
| `html-tag` | lessons, quiz prompt, options and explanation, task text, lab.yaml hints, i18n | raw `script iframe object embed style form link meta base`; `svg` with script or foreignObject |
| `html-event-handler` | same, tenant bundles only (first-party prose may quote JSX) | `on*=` attributes inside a tag |
| `dangerous-url` | same | `javascript:`, `vbscript:`, `data:text/html` in links, images, `href` and `src` |
| `external-image` | same | images on a host outside `imageHosts` in `markup.go`; relative paths are fine |
| `tracking-image` | same | images on an allowed host with 1x1 size or a tracker hint in the address (`utm_`, `track`, `pixel`, `beacon`, `uid`, `cid`, `email`) |
| `secret-private-key`, `secret-aws-key`, `secret-token`, `secret-jwt` | `setup.sh`, `grader/`, `solution/`, `lab.yaml`, `recipe.yaml` | real-looking keys and tokens; obvious dummies (`example`, `changeme`) pass |
| `secret-assigned` | scripts and `recipe.yaml` | `password`, `api_key`, `secret` or `token` set to a literal that is not a placeholder |
| `lab-yaml` | `lab.yaml` | a file that is not readable YAML |
| `lab-image-unpinned` | `lab.yaml` | an environment image without a tag or with `:latest` |
| `lab-dangerous-key` | `lab.yaml` | `privileged`, `hostNetwork`, `volumes`, `mounts`, `cap_add`, `devices` and the others in `dangerousKeys` |
| `lab-limit` | `lab.yaml` | `max_duration` over 240 minutes, `max_resets` over 20, `hint_penalty_pct` over 100, a bad port, `verify_timeout_seconds` over 120 |
| `lab-image-not-allowed` | tenant only | an image outside `labimages.AllowedForTenant` |
| `lab-recipe`, `lab-ungradable` | tenant only | recipe labs; labs that are not code labs and have no grader script |
