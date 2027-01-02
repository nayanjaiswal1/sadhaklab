# Activity

Read-only, day-by-day timeline of what a student did (dashboard "Recent activity", `/activity`), plus the weekly and
monthly recap built on the same events.

## Where it lives
- `backend/internal/activity`: `GET /api/activity` (`limit`, `cursor`, `tz`). No event table; `eventsCTE` in `repo.go`
  is a `UNION ALL` over the source tables.
- `backend/internal/weeklyrecap`: `/api/me/{weekly,monthly}-recap` and `.../export.csv`.
  Pages `/learning/recap`, `/learning/recap/monthly`.
- Jobs `weekly_recap.fanout` and `weekly_recap.user` (`backend/internal/jobs/handlers/weekly_recap.go`).

## Rules
- Tenancy: module, course, quiz, reflection and lab events are filtered to the active org. Path problems, card reviews,
  highlights and mistakes are personal data with no org filter. This is intentional: do not add one.
- The admin user overview (`GET /api/admin/rbac/users/{userID}/overview`) must pass the feed through
  `activity.OrgVisible`: it drops highlights, mistakes and card reviews and blanks reflection text, because an org
  admin may see what a member did in org courses, not what they wrote.
- A new source is one `UNION ALL` branch plus a partial `(user_id, ts DESC)` index in a new migration (each branch
  needs the index to keep the `MergeAppend` plan).
- Feed and recap share `eventsCTE`, so their kinds stay in sync.

## Data
- Quiz modules are left out of `module_completed` (their `quiz_attempt` shows them); knowledge-check attempts are left
  out of `quiz_attempt`.
- The feed folds consecutive same-kind, same-title events within 30 minutes into one entry with `count`.
- `key` (`<kind>:<source id>`) is the cursor tiebreak, as the sources share no id.
- `day` is cut by `tz` (minutes east of UTC), else the saved `user_profiles.timezone`, else UTC.
- Every card review writes `completions` in the same transaction as the `srs_items` update (`srs.ReviewCard`);
  `srs_items` holds only current state.

## Flow
Weekly recap: cron `0 9 * * 0` (UTC for everyone) enqueues one `weekly_recap.user` job per active user with an org
membership (key `weekly_recap:{isoYear-Www}:{userID}`). The user job sends nothing with no activity and no streak,
else enqueues `email.send` (key `weekly_recap_email:{week}:{userID}`) with one-click unsubscribe and
`List-Unsubscribe`, so it is logged as marketing and an unsubscribe suppresses it. Opt-out:
`user_profiles.notifications.weekly_recap = false` (absent = on).

## Limits and open problems
- Streaks look back at most 366 days; an unfinished period never breaks a streak.
- The monthly recap uses UTC calendar months and is not emailed.

## Not built
`coding_submissions`, `practice_sessions` and `wiki_pages` as activity sources.
