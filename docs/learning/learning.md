# Learning

Code execution, spaced repetition, revision plans, certificates and highlights. Assessment routes are in
`docs/index/backend.md`; public (no account) tests in [public-tests.md](public-tests.md).

## Where it lives

- Backend: `internal/assessment`, `internal/codingpractice`, `internal/srs`, `internal/revisionplan`,
  `internal/certificates`, `internal/highlights`.
- Env: `PISTON_URL`, `JUDGE0_URL`, `JUDGE0_TOKEN`.
- Pages: `/learning/highlights`, `/platform/highlights`, `/certificates/[uuid]` (public).

## Code execution

- `assessment.NewExecutor`: `PISTON_URL` wins, then `JUDGE0_URL`, else `unavailableExecutor` (coding answers stay
  ungraded for manual review; MCQ is unaffected). Questions with runtime `sandbox` use the lab sandbox executor.
- Practice problems: `POST /api/problems/{id}/run` (20/min per user) and `/submit` (10/min per user), code up to 64 KB,
  gated on `practice.use`. Attempts run code via `POST /api/attempts/{id}/questions/{aqID}/run`.

## Spaced Repetition (SM-2)

- `srs.SM2` is the only scheduler (no AI). Quality is 0-3: 0-1 reset to 1 day and lower ease by 0.15 (floor 1.3),
  2 keeps ease, 3 adds 0.1. Intervals 1, 6, then interval x ease, capped at 3650 days. Due dates use the user's timezone.
- Every review goes through `srs.ReviewCard` (HTTP and MCP `mark_revision_result`). One statement updates
  `srs_items` and inserts the `completions` row (the only review history), guarded on `last_reviewed_at` so a
  concurrent review gets a conflict. It feeds `card_reviewed` in [activity.md](activity.md).
- Cards come from wrong assessment answers, mistakes, saved highlights, captures, interview prep and daily AI cards.
- Routes (`content.srs`): `GET /api/srs/due` (max 200), `GET /api/srs/struggling`, `POST /api/srs/review`.
- Due queue is weakest first: overdue days + 3 x `lapses` (reviews with quality <= 1), then lowest ease.
  Struggling = up to 5 cards with 4+ lapses, due or not.
- Daily cards: cron `srs.daily_cards` enqueues `srs.daily_cards_user` for `flashcards`-entitled users at 05:00 local
  (key `srs_daily:{date}:{user}`). One cheap AI call over the last 3 days of activity (card reviews excluded), up to
  6 cards, deduped against the latest 300 fronts. No activity means no AI call. Code: `srs/daily.go`,
  `jobs/handlers/srs_daily.go`.
- Mistakes and highlights are `learning_annotations` rows, each with at most one card (`srs_items.annotation_id`).
  The row and a templated card are written in one transaction; after commit one `annotation_card_generate` job rewrites
  the card (flag `meta.card_ai`); if AI fails the template stays. `mistake_card_generate` is still accepted for old jobs.
- Un-saving a highlight deletes its card only if never reviewed. A mistake is resolved when its card reaches
  `interval_days >= 21` or its topic point is fixed, known or mastered (derived on read).

## Revision plan and certificates

- `POST /api/courses/{id}/revision-plan` needs every module completed; it enqueues an LLM job. One row per user and
  course; posting again regenerates it. Read with `GET .../revision-plan/me`; `GET .../revision-skill` downloads a skill.
- Final test (`PUT /api/courses/{id}/final-test`, `courses.edit`): MCQ and coding questions. Students need enrollment
  and all modules done. The attempt cap is enforced under a row lock (`CreateAttemptCapped`); passing issues the
  certificate.
- Other issue paths: threshold claim (`POST /api/courses/{id}/certificates`, paid courses need a completed purchase),
  manual issue by an assigned mentor, project completion. Revocable. `GET /api/certificates/{uuid}` is public.

## Highlights

- `source_type` is `wiki_page`, `lesson` or `problem` only. Never mount `HighlightProvider` on an assessment attempt:
  AI help during an exam is cheating.
- AI explanations are shared across users, cached by SHA-256 of `lower(trim(text))|source_type|source_id`;
  `serve_count` drives platform-staff analytics (`/api/admin/highlights/analytics`, `/groups`). Never put per-learner
  context in the prompt: the answer is served to others.

## API Endpoints

Route list: `docs/index/backend.md`. Non-obvious contract:

- `GET /api/assessments/grading-queue?limit=` (1-50, `assessments.view_results`): submitted or `eval_failed` attempts
  with at least one answer whose `evaluated_at` is NULL, oldest first. There is no "pending grading" status; a score
  override sets `evaluated_at`. Mentors without `groups.manage` see only their groups' members.
