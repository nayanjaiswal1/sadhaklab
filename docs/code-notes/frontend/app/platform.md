# frontend/app/platform

## Active counts
Three different definitions, each labelled as such:
- `/platform` "Active users": any user with `last_active_at` in the window, any role or org.
- `/platform/orgs/[id]` "Active learners": active org members with the learner role, 30 days.
- `/platform/lab-economics` "lab learners": distinct users who started a non-test lab session in the window.

## page.tsx

### `PlatformOverviewPage`
The layout guards the console and the API re-checks the role.
Failed-webhook count comes from `ops.failed_webhooks`; counting one list page caps at the page size.
