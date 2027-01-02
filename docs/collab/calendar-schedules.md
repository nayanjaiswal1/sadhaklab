# Schedules in the calendar

Groups, courses, lessons (`course_modules`) and assessments can have a `starts_at`/`ends_at` window. It shows read-only in
the in-app calendar of everyone it concerns. There is no sync step, button or job.

## Where it lives

`Repo.ListRange` in `backend/internal/calendar/repo.go`, behind `GET /api/calendar/events`.

| Source | Who sees it |
|---|---|
| `listVirtualAssessmentEvents` | people or groups the assessment is assigned to, and people enrolled in a course with a lesson that uses it |
| `listVirtualGroupEvents` | rows in `group_members` |
| `listVirtualCourseEvents` | people enrolled in the course |
| `listVirtualLessonEvents` | people enrolled in the lesson's course |

## Rules

- These entries are computed on every read and never stored, so enrolling, leaving or changing a date shows on the next read.
- They carry `is_virtual: true`. Their event types (`assessment`, `group`, `course`, `lesson`) are never valid on a stored
  `calendar_events` row.
- The end must be after the start. The tables check it, and create and update return 422 with a `fields.ends_at` message.

## Not built

A per-user switch to hide them, and pushing them to Google Calendar ([calendar-sync.md](../planned/calendar-sync.md)).
