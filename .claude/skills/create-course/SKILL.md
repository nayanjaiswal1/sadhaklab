---
name: create-course
description: "Reference for authoring a MindForge course as a bundle folder (content/bundles/<slug>/): course.yaml, lesson markdown, quiz yaml, lab folders, stable_key rules, and the mf build/verify/publish workflow plus tenant import. Use whenever asked to create, seed, or author a course, a lab, a quiz, or course content."
---

# Authoring a MindForge course

First-party courses are readable folders in the private `lms-content` repo. `mf` turns a folder into an immutable,
digest-addressed bundle; the platform serves releases of it.

**Never edit `content/`, `lab-images/` or `scripts/cheats/` in this checkout**: they are git-ignored copies that
`scripts/content-sync.sh` deletes and replaces. Edit `content/bundles/<slug>/` in an lms-content checkout and open the PR there
([docs/content/content-repo.md](../../../docs/content/content-repo.md)). Paths below are relative to that checkout's root, or
to this one after a sync.

- Release checklist (lint, review, approval, tenant upload): [docs/content/course-recipe.md](../../../docs/content/course-recipe.md)
- Architecture, `mf` commands, publishing: [docs/content/content-pipeline.md](../../../docs/content/content-pipeline.md)
- Folder format, source of truth: `backend/internal/contentpipeline/bundle/bundle.go`, `canonical/types.go`, `validate.go`
- Examples: `content/bundles/git` (lessons with labs, quizzes), `fast-kubernetes`, `production-debugging` (recipe labs)

The old markdown pipeline (`coursegen generate`, `content/courses/`) is deleted. Never reintroduce it.

## Layout

```
content/bundles/<slug>/
  course.yaml                         slug, schema_version: 1, title, description, difficulty, tags,
                                      is_free, is_public, cover_url, enforce_sequential, aliases
  modules/NN-<section>/PP-<key>.md          lesson (yaml frontmatter + markdown body)
  modules/NN-<section>/PP-<key>.quiz.yaml   quiz
  labs/<key>/lab.yaml  setup.sh  files/<path>  tasks/<task>.md  grader/<task>.sh  solution/<task>.sh  recipe.yaml
  i18n/<lang>/<lesson stable_key>.md        optional translated lesson body
  output-questions.yaml                     optional "predict the output" questions (shown in the Revision tab)
```

- `course.yaml` is strict: unknown keys fail. `slug` matches `^[a-z0-9][a-z0-9-]*$`; `difficulty` is
  beginner|intermediate|advanced|expert; `aliases: [{from_key, to_key}]`.
- Lesson/quiz frontmatter carries the real data (`section`, `section_position`, `position`,
  `stable_key`, ...). The `NN-`/`PP-` file prefixes and file names are derived from it; `mf` reads the
  frontmatter, not the names. Keep them consistent so the folder sorts like the course. Unrecognized files fail the build.
- Unknown yaml keys fail everywhere (strict decode). Copy the shape of an existing file; do not invent fields.
- `lab.yaml` of a lesson's lab sets `lesson: <lesson stable_key>`; the lab folder is `labs/<lesson key>/`.
  A standalone lab (own module) carries the common fields (`stable_key`, `section`, `title`, `position`, ...) itself.
- Task text, graders, solutions, setup and starter files live in their own files, not inline in `lab.yaml`.
  `solution/*.sh` is never shipped to students or any API.

## Identity rules (never break)

- Every entity (course, section content, lesson, quiz, question, lab, task) has a `stable_key`. All row ids derive
  from it (UUIDv5, `canonical/ids.go`). Never change a published key and never reuse one for different content, or progress, enrollments and sessions detach.
- Renaming = new `stable_key` plus `aliases: [{from_key: old, to_key: new}]` in `course.yaml` so progress follows.
- Removing content soft-deletes it; ingest never deletes rows that hold progress.
- A `<key>` folder name is the key with characters outside `[A-Za-z0-9._-]` replaced by `-`; two keys
  that collide after that fail the build.

## Frontmatter / fields

Lesson (`canonical.Lesson`): `kind: lesson`, `stable_key`, `course`, `section`, `section_title`,
`section_position`, `section_group` (optional), `title`, `position`, `estimated_minutes`, `source` (list;
upstream references), optional `type: system_design`. Zero values may be omitted. Body becomes
`course_modules.content_body` of a `notes` module. Rules: [references/lessons.md](references/lessons.md).

Quiz (`.quiz.yaml`): common fields as above plus `pass_percentage`, `duration_minutes`, `questions[]` with
`stable_key, type (mcq|coding|subjective|fill_blank|code_order), difficulty, points, prompt`; mcq adds `multiple`,
`options[{text,correct}]`, `explanation` (>=2 options, exactly one `correct` unless `multiple`); coding adds
`languages`, `starter_code`, `test_cases[{stdin,expected,hidden,weight}]` (>=1). Question `difficulty` is
`beginner|intermediate|advanced|expert`, not easy/medium/hard.
`fill_blank`: write `___` in `prompt` once per blank and list `blanks[{answers,case_sensitive,tolerance}]` in the
same order (`tolerance` only with numeric answers). `code_order`: `blocks` (2-40 code lines or chunks in the correct
order), optional `language`. Both take `explanation`. Coding questions of a practice quiz (`practice: true`,
at most 100 problems) also take `editorial` (markdown), `hints` (ordered list), `hint_penalty_pct` (0-50 per hint).

Output questions (`output-questions.yaml`, strict): `questions[]` with `stable_key, topic, language
(javascript|typescript|python|go|java|sql|bash), difficulty, prompt` (one line), `code`, `output` (exact
stdout), `options` (2-6 distinct, exactly one equal to `output`), `explanation`. Run every snippet and paste
its real output; see docs/learning/courses.md "Output questions".

Lab fields: [references/labs.md](references/labs.md). Special images: [references/lab-images.md](references/lab-images.md).

## Workflow

```bash
cd backend
go run ./cmd/mf build  --in <lms-content>/content/bundles/<slug> --out /tmp/mf-out           # validate, lint, print digest
go run ./cmd/mf verify --in <lms-content>/content/bundles/<slug> --out /tmp/<slug>.json      # needs Docker + lab images
```

1. Edit the bundle folder in lms-content.
2. `mf build`: fails on any validation or lint error.
3. `mf verify`: over 3 seeds the solution must pass, the untouched starter and an empty sandbox must fail. Recipe and code labs are
   skipped; recipes are proven by `coursegen blocks verify`. An unverified lab is unshipped: never commit a lab you have not run
   on its real image, and never change a lab image and content in the same PR.
4. Local DB (ask the user first): `LMS_CONTENT_LOCAL=<lms-content> bash scripts/content-sync.sh`, then `make seed-courses`.
5. Publishing needs the user's go-ahead and a passing verify result for the exact digest: content-pipeline.md, "Publishing".
6. Tenants upload the `.tgz` from `mf build` to `POST /api/orgs/{id}/content/imports` (`content.import`). Tenant bundles must verify
   with no skipped labs and may not contain recipe labs.

Never create modules by SQL. `POST /api/sections/{id}/modules` rejects `type=lab`: labs come only from bundles or the lab library.
