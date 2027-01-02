# Public tests and anonymous course reading

Hiring-style tests and opted-in courses that work without an account.

## Where it lives

- Tests: `backend/internal/assessment/handler_public.go`, `repo_public.go`; routes `/api/p/{code}` (+ `/start`,
  `/submit`, `/result`). The link card (`/hire/{short_code}`) shows for `parent_type = 'hiring'` in the assessment editor.
- Courses: `frontend/lib/courses/anon-progress.ts`, `frontend/proxy.ts`, `<AnonProgressMigrator>` in
  `app/(app)/layout.tsx`.
- Env: `RETENTION_PUBLIC_CANDIDATES_DAYS` (default 180).

## Rules

### Public tests

- Reachable by `short_code` only while status is `published`; start also enforces `starts_at`/`ends_at`.
- Name and email are required, phone optional. Candidates are `assessment_attempts` rows with `user_id IS NULL` and
  `anonymous_identity` JSON; there is no separate table.
- `max_attempts` is enforced per email per test under an advisory lock around count-then-insert.
- The candidate token is sent only in the `X-Attempt-Token` header (never the URL), stored hashed, works only for its
  own test and expires at start + duration + 24 h.
- The server enforces the time limit (submit allowed until duration + 2 min). Start body 4 KB, submit 1 MB.
- Score and pass are returned only when `show_results` is on.
- Submit grades MCQ, fill-blank, code-order and coding; coding runs through the executor. Other types score 0 until a
  manager overrides the score (`PATCH /api/assessments/{id}/candidates/{candidateID}/override`).
- The retention job nulls `anonymous_identity` and `answers` after the retention window; scores remain.

### Anonymous course reading

- `GET /api/public/courses/{slug}/tree` serves only published public courses (else 404); gated modules are locked. Course.yaml
  `is_public: true` opts a canonical course in ([courses.md](courses.md)).
- Only `notes` and `system_design` modules render; video, pdf, assessment, lab and graded or stateful segments prompt
  sign-in.
- Nothing is written server-side: progress, notes and reflections stay in `localStorage`
  (`mf_anon_progress:{courseId}`).
- `proxy.ts` skips the login redirect for `/courses/{slug}/learn*` only when there is no access or refresh cookie, even
  an expired one. The backend still authorizes.

## Flow

After login, the migrator calls `POST /api/courses/{courseID}/anon-progress/migrate`: it enrolls (free courses only),
replays completions through `Service.CompleteModule` (so rewards fire; gated and non-client-completable modules are
skipped), upserts notes and reflections, then the client
clears storage. Safe to repeat. On a paid public course the reflection migrates but the note is skipped (needs
enrollment).
