# backend/internal/contentpipeline/generator

## allowlist_test.go

### `func TestCourseLabImagesAreInDevAllowlist`
The dev org's `allowed_images` is all-or-nothing, so every course lab image must be in `dev_seed.sql`.

## generator.go

### `const PlatformOrgID, PlatformAuthorID, seededStudentID`
First-party defaults matching `backend/db/fixtures/dev_seed.sql` / `platform-author.sql`. Tenant ingest passes its
own org and creator.

### `type Options`
- Zero value = first-party output and must stay byte-identical to the baseline.
- `IDNamespace` makes tenant ids derive from (org, key), so they cannot overwrite first-party rows.
- `Additive` (tenant) only upserts: no dev enrollment, no pruning (ingest soft-deletes itself).
- `LabVersion > 0` inserts new immutable lab and question versions so pinned sessions and attempts keep theirs.

### `const Version`
Bump when Render's output for the same input changes; release manifests record it.

### `func ValidateSectionGroups`
Render takes the first `section_group` per section, so a mismatch must fail here.

## generator_test.go

### `func TestRender_HostileValuesNeverEscapeLiterals`
Bundle values must never leave their SQL literal or comment.

## json_shapes.go

### `type taskSnapshotJSON`
Mirrors `labs.TaskSnapshot`; `solution_script` must never be in it.

### `type knowledgeCheckEntryJSON`
`sql` questions carry no answer key: there is no server-side SQL executor.

## render.go

### `func Render`
One transaction per file: `course_modules.lab_id` is deferred and written before its `lab_definitions` row, so
plain autocommit `psql < file` would fail. Additive scripts run inside the caller's transaction.

### `func renderCourse`
- Never put bundle values in SQL comments: a line break would execute the rest.
- Existing sections and modules are parked at position+100000 before upserts (unique positions), then pruned,
  modules before sections.
- A pruned module's lab is deleted only if no session used it; otherwise the delete fails and history is kept.
  Modules are unlinked from the lab first (`lab_id` is ON DELETE RESTRICT).

## render_lab.go

### `func renderLab`
The `lab` module row must carry `lab_id` in the same INSERT (`lab_module_has_lab` CHECK).

### `func renderLabRows`
- Order: definition (unpublished), tasks, version, version items, publish.
- Tasks are pruned (first-party only; completions cascade) and parked before upsert (unique positions).
- `Repo.GetPublishedVersion` reads `lab_task_version_items`; without those rows every student lab endpoint 404s.
- First-party upserts version 1 in place, safe only for seed/dev databases with no live sessions. It publishes only
  while `published_version_id` is NULL, so an instructor publish is never reverted.

### `func buildSetupScript`
Containers drop all capabilities; written files get 666 and directories 777 so the terminal and the file-explorer
PUT can edit them.

### `func heredocTag`
The tag is extended until no content line equals it, else content would run as shell.

## render_lesson.go

### `func parseKnowledgeCheck`
All blocks of a lesson merge; a duplicate question id is an error (it would grade against the wrong key).

## render_practice.go

### `func renderPractice`
Removed problems are retired, never deleted, in both modes: submission history survives.

## render_quiz.go

### `func renderQuiz`
Order: questions, assessment, links, module (the module references the assessment).
ponytail: a removed question with attempt answers stays in the live quiz, because answers cascade from
`assessment_questions` and there is no retired flag; `total_points` counts it.

### `func renderQuestionCategory`
Publish puts quiz questions under a category named after the course, only for uncategorized ones (an author's move
is kept).

## render_recipe_lab.go

### `func renderRecipeLabRows`
Emits only the unpublished lab and a platform `lab_recipes` row; `coursegen blocks import` publishes through the
instructor path. Platform recipes are first-party only.

## sql.go

### `func dollarQuote`
Content is untrusted: the tag is extended until the content cannot close the literal. Non-colliding content keeps
the plain tag, so first-party output is unchanged.
