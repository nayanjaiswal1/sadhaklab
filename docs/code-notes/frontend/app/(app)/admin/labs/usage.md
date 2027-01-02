# frontend/app/(app)/admin/labs/usage

## lab-usage-view.tsx

### `minutesMatchingTotal`

Rows use largest-remainder rounding so they add up to the total tile (QA #794). Usage of purged sessions
(`session_id` SET NULL) appears as "Deleted sessions" rows instead of vanishing.
