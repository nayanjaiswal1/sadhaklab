# Analytics

Read-only course analytics for instructors and org admins: funnel, lesson drop-off, hardest questions, helpfulness,
video reach, at-risk students, enrollment trend, revenue per course.

## Where it lives
- `backend/internal/courses`: `repo_analytics.go`, `handler_analytics.go`, `handler_analytics_export.go`,
  `lesson_helpfulness.go`, `watch.go` (video reach).
- Pages `/teach/analytics`, `/courses/[slug]/edit/analytics`.
- Env: `ANALYTICS_RATE_LIMIT_MAX` (60) per `ANALYTICS_RATE_LIMIT_WINDOW` (1m), per user, 429.

## Rules
- All routes need `courses.view_analytics`. Every query is scoped by `claims.OrgID`; per-course queries call
  `ownsCourse` first, so another org's or a non-UUID course id is 404.
- Out-of-range or malformed params are 422 with field errors, not clamped.

## API
Routes are in `docs/index/`. Bounds (default, range):
- `.../analytics`: `days` 30 (7-180), `lessons_limit` 100 (1-200), `lessons_offset`.
- `.../analytics/questions`: `limit` 10 (1-200), `min_answers` 5 (1-1000).
- `.../analytics/students`: `risk` `at_risk`|`all`, `inactive_days` 14 (1-365), `max_progress_pct` 25 (0-100),
  `limit` 25.
- `/api/analytics/courses`: `limit` 20, `mine=true` = only courses the caller created. `export.csv` exports all.

## Data
- Completed (funnel, students, summaries): every non-deleted module has `module_progress.status = 'completed'`. A
  course with no modules has no completers. These queries do not read `enrollments.completed_at`.
- Drop-off: lessons in section then module order, `max(previous completed - this completed, 0)`; first lesson 0.
- Hardest questions: correct rate per evaluated answer (not per student), over assessment modules and module
  knowledge checks, only from students enrolled in this course (a shared quiz must not mix cohorts).
- Helpfulness: one vote per learner and lesson (`feedback`, `kind='helpful'`). `helpful_pct` is null below 5 votes;
  flagged at 5+ votes and under 60%. `reasons` = 3 newest thumbs-down comments.
- Last active: later of `enrolled_at` and newest `module_progress.updated_at`.
- At risk: not completed AND enrolled at least `inactive_days` ago (grace for new students) AND (inactive that long OR
  progress below `max_progress_pct`). The student list shows only active org members.
- Trend buckets are days in the viewer's saved timezone, zero-filled, ending today.
- "Falling behind" in course summaries is fixed at 14 days inactive and not completed.

## Limits and open problems
- `total` is 0 when the offset is past the end (`count(*) OVER()`).
- Video reach counts only the lesson's current file.
