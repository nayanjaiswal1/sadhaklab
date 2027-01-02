# Code Flow Map

Where each feature starts and the cross-package hops an agent cannot see from one file. Routes, files and the tables
each package touches are in the generated [code index](index/README.md).

Frontend paths are under `frontend/`. Only features with such hops are listed; the code index
lists every package.

## Rules across features

- Auth: JWT in an httpOnly cookie, then `auth` middleware, then `authz.RequirePermission` per route. The UI gate is UX
  only; the backend re-checks entitlements.
- Tenancy: queries are scoped by the org and user from the token.
- AI: check DB/cache first, call once, persist (CLAUDE.md rule). Providers and quota come from kit `llm`; MindForge
  prompts are in `backend/internal/ai/prompts.go`.
- Slow or bursty work (AI generation, email, reminders, escalations) goes through `jobs`, not the request handler.
- Frontend: server code uses `lib/server/api.ts`, client code `lib/client/api.ts`; no hand-built cookie headers.

## Identity and access

| Feature | Start | Backend | Hops that matter |
|---|---|---|---|
| Auth | `app/login`, `app/register`, `app/verify-email`, `app/(app)/settings/security` | `backend/internal/auth/`, `backend/internal/session/` | Redis JTI blocklist and session-version cache drive logout-all and forced re-auth; WebAuthn ceremony state is in Redis; auth email is queued |
| RBAC | `app/(app)/admin/rbac` | `backend/internal/authz/` | Resolved permissions are cached; every RBAC change writes an audit row |
| Organizations | `app/org`, `app/org-select`, `app/(app)/org/settings` | `backend/internal/orgs/` | Invites are jobs; demoting or removing a member bumps `session_version` |
| Onboarding | `app/onboarding` | `backend/internal/onboarding/` | Writes columns on `user_profiles` (shared with Profile); feeds roadmap generation |
| Profile | `app/(app)/settings/profile` | `backend/internal/profile/` | Avatar upload uses kit `storage` (noop client without MinIO) |
| Features | layout gates on `/api/me/features` | `backend/internal/features/` | Flags and entitlements |

## Learning

| Feature | Start | Backend | Hops that matter |
|---|---|---|---|
| Courses | `app/(app)/courses` | `backend/internal/courses/` | Labs and assessments call `courses.MarkModuleCompleted`; fork clones content; paid enrolment goes to payments |
| Practice | `app/(app)/practice` | `backend/internal/practice/` | Every submitted answer is LLM graded |
| SRS | `app/(app)/learning/revision` | `backend/internal/srs/` | SM-2 scheduling over `srs_items` |
| Revision plan | course progress views | `backend/internal/revisionplan/` | Job `revision_plan_generate` ranks weak topics with the LLM |
| Rewards | `app/(app)/leaderboard` | `backend/internal/rewards/` | Leaderboard is a Redis sorted set, not Postgres |
| Labs | `app/(app)/labs` | `backend/internal/labs/` | `LABS_RUNTIME` picks Docker or Kubernetes; warm pool; per-session WebSocket JWT via labproxy; Piston for ad-hoc runs. See [labs.md](labs/labs.md) |
| Learning paths | `app/(app)/paths` | `backend/internal/paths/` | Progress is keyed by `topic_tag` across paths; subscribe stays synced, fork snapshots; roadmap generation is a job, 3 per day, unmatched links stay NULL. See [paths.md](learning/paths.md) |
| Tasks ("What now") | `app/(standalone)/now` | `backend/internal/tasks/` | Deterministic scoring, no AI; old tasks decay |

## Assessment and interview

- **Assessments and batches**: `app/(app)/assessments`, `app/(app)/question-bank`, `app/(app)/groups`,
  `backend/internal/assessment/` (`service.go`, `repo*.go` per domain).
  - `executor.go` picks the code runner (Piston, Judge0).
  - Subjective answers are `eval.subjective` jobs (`evaluator.go`), stored in `attempt_answers.ai_feedback`.
  - Passing an embedded assessment completes the module and awards rewards.
  - Excel batch import is parse, validate, confirm. Anti-cheat events are logged only.
- **Public (anonymous) tests**: `app/(public)/hire/[code]`, `/api/p/{code}` routes in the same package; rate limited
  per IP, result read needs `X-Attempt-Token`.
- **Interview prep**: `app/(app)/interview-prep`, `backend/internal/interviewprep/`. Reuses `practice.Service` (round 1)
  and `assessment.Executor` (coding). Existing plans only: there is no create route.

## Collaboration and content

| Feature | Start | Backend | Hops that matter |
|---|---|---|---|
| Wiki | `app/(app)/wiki` | `backend/internal/wiki/` | Editor autosaves after 2s and appends a version; `tsvector` search. See [wiki.md](learning/wiki.md) |
| System design | course lesson, `components/courses/design-canvas.tsx` | `backend/internal/systemdesign/` | Saved scene gets AI feedback; course modules only |
| Mentoring | `app/(app)/mentoring`, `app/(app)/mentors` | `backend/internal/mentoring/` | A mentorship ticket is a `conversations` row; `assigned_at` is cleared when a change request reopens it; resolution can enrol via `courses.CreateEnrollmentTx` |
| Group messages, FAQs | `app/(app)/groups/[groupId]/chat` | `backend/internal/messaging/` | A message can be promoted to a course FAQ |
| Feedback | post-course/assessment/lab modals | `backend/internal/feedback/` | Ratings and experience reports (`kind = experience`) are separate rows of one table |
| Highlights | text selection on lessons | `backend/internal/highlights/` | Rows are `learning_annotations`; an explanation is generated once per text hash (`highlight_explanations`) |

## Calendar

- `app/(app)/calendar`, `backend/internal/calendar/`; external invite accept in `app/(public)/calendar`.
- Batch, course and lesson dates are virtual events computed on each read from current enrolments; nothing is stored.
- Recurrence is RRULE plus parent id and excluded occurrences. The ICS feed authenticates by token, not session.
- Google Calendar sync is not built ([planned/calendar-sync.md](planned/calendar-sync.md)); the Google code in
  `backend/internal/meetings/` is for meeting links.

## Commerce

| Feature | Start | Backend | Hops that matter |
|---|---|---|---|
| Payments | course enrol | `backend/internal/payments/`, `backend/internal/courses/` | Stripe, Razorpay or stub behind one interface; the webhook confirms payment before enrolment is active |
| Subscriptions | `app/(app)/billing`, `app/platform/payments` | `backend/internal/subscriptions/` | Webhook, `subscriptions.ApplyEvent`, `accounttier.ReplaceTx` in one transaction; hourly `subscriptions.sweep`. Off until configured: [billing.md](money/billing.md#subscriptions) |

## Platform

- **Jobs**: `backend/internal/jobs/` (queue, registry, management API), workers in `backend/internal/jobs/handlers/`,
  UI `app/(app)/org/settings/jobs` and `app/platform/jobs`.
- **Content pipeline**: `backend/internal/contentpipeline/`, driven by `backend/cmd/mf` and `backend/cmd/coursegen`.
  See [content-pipeline.md](content/content-pipeline.md).
