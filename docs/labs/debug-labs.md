# Debug labs

A debug lab gives a student a running app with one to three injected faults, a ticket, and an IDE. The student finds
the root cause, fixes it, writes a regression test and an incident write-up. Labs are composed from blocks in a
builder and must pass a verify matrix before they can be published.

Runtime, sessions and proxying shared by all labs are in [labs.md](labs.md).

## Where it lives

| Part | Where |
|---|---|
| Lab kind interface and the `debug` kind | `backend/internal/labkinds` |
| Composition engine, recipes, blocks, author API | `backend/internal/labblock`, `backend/internal/labauthor` |
| Build, verify, publish, labset import, build GC | `backend/internal/labbuild`, `backend/internal/contentpipeline/verify` |
| Bundle store keys | `backend/internal/labbundle` |
| Sessions, clean-room grading, hints, activity | `backend/internal/labs` |
| Add from library | `backend/internal/library` |
| Commands | `backend/cmd/coursegen` (`blocks sync`, `blocks verify`, `blocks publish-labset`, labset import) |
| Student UI by kind | `frontend/components/labs/kinds/`, `frontend/lib/labs/kinds/` |
| Builder UI | `frontend/app/(app)/teach/labs`, `frontend/components/labs/builder`, `frontend/lib/labs/builder` |
| Jobs | `lab.recipe_build`, `lab.recipe_verify`, `lab.build_gc`, `lab.bundle_gc` |
| Block sources, recipes, sandbox images | `content/lab-blocks/`, `content/bundles/*/labs/*/recipe.yaml`, `lab-images/` |

`content/` and `lab-images/` come from a private repo: see [content-repo.md](../content/content-repo.md). The renderer
(`mf-build`), `grade.sh` and the probes live in `lab-images/`, so statements about them here are marked "renderer".

Env vars (defaults): `LABS_GRADE_TIMEOUT` (4m), `LABS_CLEANROOM_MAX_CONCURRENT` (4), `LABAUTHOR_DRAFT_RATE_MAX` (10) per
`LABAUTHOR_DRAFT_RATE_WINDOW` (1h), `LAB_BUILDS_PER_USER_DAY` (10). Build capacity variables are in
[infrastructure.md](../core/infrastructure.md).

## Generic lab-kind architecture

- `lab_definitions.lab_type` is the closed runtime shape (DB CHECK); the runtime finds the kind by it.
  `lab_recipes.lab_kind` is the open plugin identity (no CHECK). For `debug` they are the same word.
- Shared code never branches on "debug". It asks the `Kind` interface (`labkinds/kind.go`): tasks, grade modes, verify
  matrix, recipe rules, image, render spec, session payload, debrief, hint context, write-up rubric.
- To add a kind: one backend file that implements `Kind` and registers itself in `init()` (plus a `lab_type` CHECK value
  if the runtime shape is new); on the frontend a block type in `LabKindBlocks` (`lib/labs.ts`), a workspace in
  `workspace-registry.ts`, and optionally a debrief (`debrief-registry.ts`), catalog grouping (`lib/labs/kinds/catalog.ts`)
  and icon and label (`lib/labs/lab-type-ui.ts`).
- **Session payload never contains the root cause, fix, rubric or bundles.** It has only the brief, IDE port and app
  ports. The debrief (root cause, fix diff, score, review, student diff) is served only when the session is `completed`.

### Tasks of a debug lab

| Task | Points | Required | Graded by |
|---|---|---|---|
| symptom | 40 | yes | probes against the running app |
| regression | 30 | yes | the app's hidden regression suite |
| student-test | 15 | no | the student's test must fail on the broken app and pass on the fix |
| writeup | 15 | no | AI review of `INCIDENT.md` against the rubric |

The session stays active after the required tasks pass, until Finish (`POST .../end`) or the deadline, so the student can
still do the write-up.

## Runtime and grading

Rules:

- **Hidden tests and the grader never enter the student container.** It gets only the workspace bundle.
- **Bundles live in the private store only** (`lab-bundles/<sha256>.tar.gz`, sha checked on download). The public
  storage client makes its bucket world-readable; never use it for bundles.
- **Variant:** sha256(user, lab) modulo the number of variants, fixed at session start in `lab_sessions.variant_key`.
- **A republish never changes a running session.** The session uses the build of its pinned task version.
- Student diff and IDE activity are snapshotted before every path that kills the container.

### Clean-room Check

1. Take the student's editable regular files (at most 16 MB; not `.git`, dependency or cache directories, logs or
   protected paths).
2. Start a fresh `mindforge-validate-grade-*` sandbox, unpack the pristine workspace, overlay the student's files.
3. Stream in the grader bundle and run `/opt/mindforge/grade.sh <mode> --seed <random>` for each mode, then kill it.

Limits: 90 s per mode, 60 s to become ready, `LABS_GRADE_TIMEOUT` overall, 30 s cooldown per session (released when
grading itself fails), `LABS_CLEANROOM_MAX_CONCURRENT` at a time per API process with a 5 s queue wait, then "busy".
Grading is detached from the request, so closing the tab does not abort it. Usage is metered as `validation_seconds`.

### Hints and write-up review

- Level 1 is the authored hint. Levels 2 and 3 use the model with the root cause, hint ladder, student diff (8 KB), last
  grader output and terminal tail (4 KB). Student-controlled text is passed as untrusted data.
- **Leak filter:** a hint that contains any added line (12 or more characters, normalized) of the reference fix is
  regenerated once, then replaced by the authored hint. The write-up task refuses hints.
- Write-up review: at most 3 per session, cached by content hash, passes at 60% of key points. Feedback must not reveal
  the points the student missed.

## Mission UI

`org_settings.labs.debug_ui` is `old` (default, also for unknown values) or `new`. Org admins set it at
`/org/settings/labs`. The server resolves it; only labs with a kind are affected.

- **The timer starts on "Start mission", not on load.** A new-UI session is created with `mission_started_at` NULL.
  `POST .../mission/start` sets it and moves `expires_at` to now plus the original budget; it is idempotent. A session
  never started still ends at its original deadline, so one session can hold a container for at most twice the budget.
- **Ship and auto-submit run one last Check, then end the session.** Auto-submit fires 20 s before `expires_at`, because
  a Check must start before the deadline.
- `evidence/` and `TICKET.md` are read-only in the editor (settings merged at seed time, `mission_ide.go`).
- The progress bar on the build screen is an estimate; the screen ends on the real SSE `ready` event.
- **Activity (tab away, paste, file open) is advisory only, never proof of cheating.** The IDE extension writes its log
  to a file the student can edit. Limits: 2,000 events per session, 50 per batch, 2 s cooldown. Students see their own;
  org admins read `GET /api/admin/labs/sessions/{id}/activity` for their own org. There is no admin page for it.

## Part 2: Lab builder

### B1. Blocks and recipes

- Block kinds: `app`, `fault`, `data`, `stub`, `env`, `check`, `ticket`, `hints`, `rubric`, `custom`, `preset`.
  Orgs can create only the text kinds (`ticket`, `hints`, `rubric`, `preset`); they have no requires, provides,
  conflicts or budget. **Code blocks come only from the repo**, because their code runs in the sandbox and grader.
- A recipe pins exact block versions. Newer versions are offered; nothing updates by itself.
- Block versions are immutable. `blocks sync` fails if the content changed and the version did not: bump the version.
- Recipe saves are optimistic on `revision`; a stale save returns `recipe_revision_conflict`.
- **Yanking** a version (super admin, audited) blocks new use and builds. It never touches live labs.

```bash
cd backend && go run ./cmd/coursegen blocks sync --dry-run   # then without --dry-run
```

It reads `../content/lab-blocks` and writes `db/fixtures/lab-blocks.generated.sql`, which
`scripts/db-seed-courses.sh` applies.

### B2. Composition rules

Checked by `labauthor` (`validate.go`) and `labkinds/debug_compose.go`, on save, in the builder and again in the build
job. Every pool combination is checked separately, up to 64. Each block must also be of an allowed kind, not yanked, not
from another org, and have valid params.

1. **Stack:** every block matches the app's stack and version range.
2. **Requires:** everything a block requires is provided by another block. An app provides its own slots and services,
   data blocks provide rows, stubs provide services.
3. **Slots:** two blocks cannot fill the same slot. Chained faults and migration slots are exempt.
4. **Chains:** a `masks` or `compounds` link targets a fault in the recipe, and links have no cycle.
5. **Conflicts:** no declared conflict is present.
6. **Every fault is provable:** at least one symptom check whose block is in the recipe; its carrier feature is covered
   by the app's regression suite (otherwise a plain git revert would pass); its fix adds a reference test that matches
   the app's test globs.
7. **Budget:** at most 25 s setup, 2 MB workspace and 512 KB grader, summed over blocks.
8. **Difficulty** is derived: hardest fault, +1 for a masking chain, +1 for two or more red herrings. Authors can override.

A debug recipe has exactly one app, one to three faults, and at most one each of ticket, hints, rubric and custom.
A custom block combines only with ticket, hints and rubric.

Slot types are `region`, `value`, `file` and `migration`. A slot marker that survives rendering is a hard error
(renderer).

### B3. Build, verify and publish

Flow:

1. `POST /recipes/{id}/builds`. A verified build with the same recipe, hash and runtime id is reused; one in flight is
   returned. Platform recipes are refused (409 `platform_recipe`).
2. `lab.recipe_build` renders every variant in a sandbox. The recipe hash must still match.
3. `lab.recipe_verify` runs the verify matrix on every variant. Status goes queued, rendering, verifying, then verified
   or failed.
4. Publish, in one transaction: lab, tasks, new task version tied to the build, catalog data, section placement.
   **The build must be verified and match the current recipe**, else 409 `build_stale`. Same build twice changes nothing.

Preview publishes a hidden private lab and starts a test session.

**Verify matrix**, per variant:

- broken: unmasked symptoms fail on a real probe, the regression suite passes, setup takes at most 30 s;
- each chain step: fixing the outer fault reveals the next one;
- full fix, with 3 seeds: everything passes;
- the reference student test on the fix;
- each authored cheat must fail a required task.

Failures named "setup", "application starts" or "integrity" do not count as a symptom. **The matrix cannot tell a symptom
that fails for the right reason from one that fails for the wrong reason: when authoring a fault, read the stderr tail of
the broken run.**

A build is unique per recipe, hash and runtime id, not across orgs, because sharing would leak another org's build. When
the image's runtime id changes, builds are marked `needs_reverify`.

#### Capacity, retries and stuck builds

- Validation sandboxes are leased from Redis: `LAB_BUILD_VALIDATE_PODS_MAX` in total and `LAB_VERIFY_PARALLEL_PER_ORG`
  per org. **Keep the per-org value below `LABS_CLEANROOM_MAX_CONCURRENT`** so builds do not starve student Checks.
- No lease, or a Pod unschedulable for `LABS_POD_UNSCHEDULABLE_GRACE`: the same job comes back in 30 s. No retry is spent
  and finished runs are kept.
- Build handlers run at most as many jobs as there are validation slots, so mail and payment jobs are not starved.
- A content error fails the build. An infrastructure error retries; after `LAB_BUILD_DEADLINE` or the last retry the
  build fails with `report.infra = true`, which means building again can succeed.
- Shutdown requeues a running build without spending a retry. Status writes are guarded, so a retry is safe.
- `lab.build_gc` (hourly) fails builds in flight for over 10 minutes with no live job, and deletes failed or superseded
  builds older than 30 days that no lab or task version uses.
- `lab.bundle_gc` deletes only keys listed in `lab_bundle_retired` for over 24 h and no longer referenced.

### B4. Builder UI

`/teach/labs` lists recipes, `/teach/labs/[recipeId]?step=` is the wizard, `/teach/labs/blocks` is the block library.
`/teach/debug-labs/*` redirects here. The recipe is saved on every change and the server validator runs on each render.
Each candidate block is judged by the real validator (`GET /recipes/{id}/candidates`), so the UI never guesses.

Steps (`frontend/lib/labs/builder/steps.ts`):

1. App
2. Faults, with chains and pools
3. Data
4. Services and environment
5. Checks
6. Ticket, with an AI draft. Drafts are cached per composition and persona; the per-user rate limit counts only
   cache misses.
7. Guidance (hints, rubric)
8. Randomize
9. Build
10. Preview
11. Publish

### B5. Platform course content

A platform debug lab is a `recipe.yaml` next to a `lab.yaml` in `content/bundles/<course>/labs/<lab>/`. `lab.yaml` needs
a `stable_key` and must not set `recipe`. Course activation creates the lab unpublished and the recipe with
`is_platform`. **Only a labset import publishes it; the app never builds it.**

```yaml
lab_kind: debug
app_range: ...
seed: 1
blocks:
  - block: <key>@<version>   # optional: role, pool, chain, params
```

#### Platform labs: CI artifacts

Recipes are verified outside the app and shipped as a **labset**: all rendered bundles, reports and a manifest.

**A labset is a secret.** It holds graders, fixes, cheats and root causes. Never put it in a registry, bucket or CI
artifact that students or the public can read; only `lab-reports/` may be shared. The cache image must be a private
package. The import script streams it to the pod over stdin.

Build the sandbox image first (needed by `blocks verify`):

```bash
docker build -t mindforge/lab-debug:1 -f lab-images/lab-debug/Dockerfile lab-images
docker network create mindforge-labs
```

Author and try one lab locally (if block versions changed, run `blocks sync` and seed first; the artifact directory must
be empty):

```bash
bash scripts/lab-verify-local.sh [recipe.yaml ...]   # verify only

cd backend && go run ./cmd/coursegen blocks verify --parallel 1 --artifact /tmp/labset-dev \
  --cache ~/.cache/mindforge-lab-verify --checker-id "$(bash ../scripts/checker-id.sh)" \
  ../content/bundles/<course>/labs/<lab>/recipe.yaml
cd .. && bash scripts/import-lab-artifacts.sh --target local --partial /tmp/labset-dev
```

The release run is in [release.md](../ops/release.md), "Labs and course content".

- The cache key is recipe hash, runtime id and checker id. `--prune` works only without recipe arguments.
- A failed recipe is retried once. Any failure writes no labset.
- **Import checks everything before it writes anything:** sha256 of every file and no extra files, runtime id equal to
  the environment's image stamp (`/opt/mindforge/RUNTIME_ID`), every platform recipe covered (`--partial` lifts only
  this check), recipe hash equal, report passed. Then it uploads, then publishes all recipes in one transaction.
- Importing the same labset again changes nothing. **Rollback is importing the older labset.**
- Rendering is not byte-identical between runs, so a repair replaces only variants whose bundles are missing from the
  store. Never replace intact ones: running sessions use them.

#### Labset in the bucket

`coursegen blocks publish-labset` stores it at `labsets/<runtime_id>.tar.gz` in the private store. The import script does
this for Kubernetes targets, never with `--partial`. A super admin can then import from `/org/settings/labs` or
`/platform/labs` (`POST /api/admin/lab-authoring/labset/import`, audited). Errors: 404 `labset_not_published`,
409 `labset_mismatch`, 422 `labset_corrupt`. An environment with its own bucket needs its own `publish-labset` run.

### B6. Variants

- Axes are params the author marked to randomize, and pools. A pool has at least 2 blocks of the same kind and category
  with difficulty within 1; each student gets one of them.
- At most 8 variants are built. Above that, 8 evenly spaced combinations are used. Range axes are thinned to 8 values.
- **Every variant is verified.** Structured params of a check cannot be randomized.
- The grader seed is random on every Check, so hard-coded answers fail.

### B7. Trust boundary

- **`labauthor.RenderLiteral` is the only way a param enters generated source.** It returns a complete quoted literal.
- A string param must declare `x-mf-use`: `text` (up to 2,000 characters, never in code) or `literal:python_str`,
  `literal:js_string`, `literal:json` (up to 200). `{{params.x}}` in code is allowed only in a `value` slot of the same
  literal type.
- Platform blocks have `org_id` NULL and are visible to all. Org blocks, recipes and builds are visible only to that org.
  This is checked again inside the build job.
- Permissions: `labauthor.compose` to build, `labauthor.manage_blocks` for org text blocks, and also `courses.publish` to
  publish. Yanking needs super admin.
- The image comes from the lab kind, never from author input.

## Part 3: Add from library

Put an existing lab, quiz or note into another course section. API in `backend/internal/library`, guarded by
`courses.edit`.

- **L0. Lookup:** find a module's lab through `course_modules.lab_id`, never `lab_definitions.module_id`; one lab can sit
  in many modules. The package is separate to avoid an import cycle between `courses` and `labs`.
- **L1. Reference or copy:** labs and quizzes are shared by reference. Notes are copied, with `copied_from_module_id`.
- **L2. Per placement:** `lab_is_required` and completion (`lab_sessions.module_id`) belong to the module, not the lab.
  A lab is visible to its own org, or to all when `library_visibility = 'platform'`. Forking a course copies both fields.
- **L3. One insert path:** `AttachTx` locks the section for the caller's org, resolves the item (lab: published, visible,
  image allowed for the org; quiz: published, same org; notes: same org), shifts positions, inserts, and audits
  `library.attach`. Lab publish uses it too.
- **L4. Catalog:** `GET /api/labs/catalog` lists published labs of the org and the platform to users with `courses.edit`
  or `labauthor.compose`.
- **L5. UI:** the section menu and picker dialog in the course editor, and the `/library` page. The UI always appends;
  the API accepts a position. "Labs" includes debug labs and "Debug labs" shows only them (`type=debug`). `stack`, `category`
  and `difficulty` match the lab's catalog data; the pages do not offer them yet. "Create debug lab here" opens the builder with course and section filled in.

## Limits and open problems

- **Offline verification has more memory than the live box.** `blocks verify` always uses the 2,048 MB `debug-ide`
  profile; `k8s/chart` values for the ideapad serve `lab-debug` with `cpu-burst` (512 MB). A lab can pass and then run
  out of memory for students.
- The clean-room limit is per API process, so it grows with replicas.
- A bundle is never deleted when a variant's brief update or labset repair replaces it, or when the transaction after an
  upload fails. Only `lab.build_gc` fills `lab_bundle_retired`.
- The variant is picked from the lab's current build before the task version is pinned. A republish in between can pin a
  build without that variant.
- Test sessions (library Try, builder Preview) skip every cap: see H5 in [labs-audit.md](labs-audit.md).

## Not built

- Quizzes shared across orgs, and a "source updated" mark on copied notes.
- Org-authored code blocks (see B1 for why).
- An admin page for session activity.
