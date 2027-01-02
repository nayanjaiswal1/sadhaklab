# Courses

Course -> sections -> modules. A module is one of `video`, `pdf`, `notes`, `assessment`, `lab`. Covers enrolment,
progress, purchase, bundles and library. See also [analytics](analytics.md).

## Where it lives
- `backend/internal/courses`; `library` (add existing items), `mentoring` + `payments` + `coupons` + `billing`
  (checkout, webhooks, refunds, gifts), `geo`, `contentrelease`. `courses` defines `CoursePurchaser`; the payment
  packages implement it (avoids an import cycle). `library` is separate for the same reason.
- Pages `/courses...`, `/bundles...`.

## Rules
- `lab` modules are never created by `POST /api/sections/{sectionID}/modules`; only `library` attach and course
  generators insert them, setting `lab_id` in the same insert. A lab module always has `lab_id`, and resolution goes
  through `course_modules.lab_id`, never `lab_definitions.module_id`. `lab_is_required` is per placement.
- Students enrol only in published courses. `POST /api/courses` always creates a draft.
- Publish locks the course row and checks in one transaction: non-blank description, price > 0 if paid, at least one
  live lesson. All failures return together as 422; not draft/review is 404. Empty sections do not block.
- Bundle-backed courses skip that guard: they ship through the [content pipeline](../content/content-pipeline.md), and
  activation needs a verified release.
- Fork deep-copies sections and modules; lab modules keep referencing the same lab (`lab_id`, `lab_is_required`
  must be copied).
- `DELETE /api/courses/{id}` archives; restore returns it to draft (both `courses.delete`).
  Permanent delete (`courses.delete_permanently`, archived only) is refused with
  409 when anyone else has progress, reviews or discussions, or there are purchases, certificates, paths, bundles,
  contests, wiki docs or content releases using it (`deleteBlockersSQL`, `delete.go`).
- Only `pdf`/`notes`-style modules complete through `PATCH .../progress`. Video completes through watch heartbeats,
  assessments through a passing attempt, labs through task verification. A module with a required lab or unpassed
  knowledge check stays open.
- `enrollments.completed_at` is set by a database trigger on `module_progress`.

## Sequential unlock and access rules
`courses.enforce_sequential` (also `course.yaml`): a module opens only when every earlier one (section, then module
order) is completed, except optional labs. Drip days, required module and course prerequisites also lock
(`access_rules.go`). Staff are exempt. One gate, `CheckModuleAccess`, covers content, notes, reflections, progress and
lab start/get; new lesson-scoped reads must use it. A locked module is 403 `module_locked` and course detail redacts
its content, storage key, assessment, lab and knowledge check.

## Course library ("Add from library")
`library.Service.Attach` (permission `courses.edit`) locks the target section (org-scoped), checks eligibility, shifts
positions, inserts and writes `audit_logs` in one transaction.
- Eligible: lab published and own org or `library_visibility='platform'`; quiz published and own org; notes own org.
- Lab and quiz placements are references (republish and attempts are shared); notes are a copy
  (`copied_from_module_id`, never re-synced).
- A platform lab's sessions count against the placing org's caps.

## Purchases & Coupons
1. `POST .../checkout` creates a `pending` row in `purchases` and a gateway session. It grants no access.
2. The return page polls `purchase-status`; a redirect never grants access.
3. The webhook (verified by gateway signature) is deduped on `payment_events (provider, event_id)`, checks amount and
   currency, then in one transaction completes the purchase, redeems the coupon, enrols and opens a mentor ticket if
   the student has no mentor.
- Currency always comes from `PAYMENTS_CURRENCY`; amounts are minor units.
- A coupon is consumed only at step 3. Caps are enforced in the database (guarded `UPDATE ... RETURNING`,
  `max_per_user` under the coupon row lock), not by read-then-write. Coupon admin needs `payments.manage_coupons`.
- A zero-total checkout completes through the same confirm path. A refund revokes access and releases the coupon.

## Country availability
`course_geo_rules`, `GET/PUT .../geo-rules` (`courses.edit`, replaces both lists; unknown or duplicated code is 400).
No rules = open. Otherwise: unknown country follows `GEO_UNKNOWN_COUNTRY_POLICY` (default `closed`), then the allow
list (403 `geo_not_allowed`), then the block list (403 `geo_blocked`). Applies to self-enrol, checkout, free-preview
reads and bundle enrol (refused courses listed in `geo_restricted_course_ids`). Already-enrolled learners and course
staff are not checked, nor are staff-made enrolments. The country comes only from `TRUSTED_COUNTRY_HEADER` on a peer in
`TRUSTED_PROXY_CIDRS`, forwarded by the frontend server, so a browser cannot choose it.

## Related courses
`.../related`: up to 6 published same-org courses not already enrolled (300 busiest scored). With embeddings (title +
description cached in `content_embeddings`, no pgvector): 0.5 similar, 0.3 taken together, 0.1 tags, 0.1 popular;
otherwise 0.45 tags, 0.35 together, 0.2 popular.

## Bundles
Ordered references to courses (max 50, one org); nothing is copied, enrolment and certificates stay per course.
- Students see only published bundles and their published courses; drafts need instructor (`include_drafts=true`).
- "Enroll in all" enrols free courses only, idempotently; paid ones return in `requires_purchase_course_ids`.
  There is no bundle price.
- `PUT /api/bundles/{id}/courses` replaces the whole list. Deleting a bundle leaves courses and progress.

## Video lessons
- One MP4 or WebM in object storage; no transcoding or watermark. Bucket `<MINIO_BUCKET>-videos` must never be public
  (the main bucket is world-readable), and `/<bucket>-videos/*` must reach storage on `MINIO_PUBLIC_ENDPOINT`. If the
  bucket cannot be created, uploads are 503.
- Upload: presigned POST straight to storage, then `complete` checks size, type and first bytes. Storage not answering
  is 503 and stays `uploading` for retry. Job `courses.video_sweep` (hourly) settles stale uploads and removes failed
  ones after a day. A new video replaces the old one and its captions. Limit `VIDEO_MAX_UPLOAD_MB` (2048).
- Playback: same access check as the lesson, signed URL valid 30 minutes. Anyone holding a live URL can use it.
- Captions: one WebVTT per language, validated, in `lesson_captions`.
- Watch heartbeats add at most the real elapsed time (first beat 60s), so replays cannot inflate it. Completion needs
  90% reached and 45% watched.
- ponytail: upload check covers the container only; codecs rely on the author's browser reading the duration.

## Lesson translations
`module_translations` holds extra language versions of a notes body only (`?lang=hi-Latn`); titles and quizzes do
not change. Quiz gating uses the original body, so translations must keep the same `knowledge-check` blocks. Write with
`PUT .../translations/{locale}` or SQL (`backend/db/fixtures/course-post-seed.sql`); there is no authoring UI.

## Output questions
"Predict the output" in a course's Revision tab (enrolled learners or org staff).
- Source `output-questions.yaml` in the course bundle (format: `create-course` skill). `canonical.ParseOutputQuestions`
  requires a known language and difficulty and 2-6 distinct options with exactly one equal to `output` (trailing
  spaces and blank end lines ignored). `lib/output-questions/grade.ts` must normalise the same way.
- The bundle keeps raw bytes (byte-exact round trip). Activation replaces the course's `course_output_questions` in the
  release transaction; a release without the file clears them.
- Run every snippet before publishing: expected output is what Node or CPython prints.
- ponytail: `mf drift --db` does not compare these rows; add them if hand edits become a risk.
- ponytail: answers and scores are not stored; add an attempts table if progress or SRS should use them.

## Data
- Section `group_title`: consecutive sections sharing it render under one heading.
- Positions are deferrable-unique, so bulk reorder and shift work inside one transaction.
- `next-topic`: most recent unfinished enrolment, else the best new free course.
  ponytail: newest 200 free courses are ranked in Go; move scoring to SQL if a catalogue outgrows it.
