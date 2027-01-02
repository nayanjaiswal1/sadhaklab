# frontend/app/(app)/dashboard/_components

## age-chip.tsx

### `TONE_CLASS`

Same 1-day / 3-day steps as the mentorship escalation job.

## attention-list.tsx

### `AttentionList`

Zero rows are omitted; a failed load is named by `LoadFailures` so it never reads as "nothing waiting".

## dashboard-route.tsx

### `DashboardRoute`

`/dashboard` opens the saved `ui_prefs.dashboard_view`, else the first permitted view; `/dashboard/<view>` without the
permission is 404. Codes and order: lib/dashboard/views.ts.

## views/organization-view.tsx

### assignments fetch

ponytail: assigned work is read from the first 100 assignments; add a backend overdue filter when an org has more.

## views/teaching-view.tsx

### `TeachingView`

Mentor sections need `mentoring.manage_batches`, the course table `courses.create` and `courses.view_analytics`,
grading `assessments.view_results`. Instructor and mentor roles stay separate.
