# backend/internal/rewards

## handler.go

### `Handler.resolveLBKey`
Scope ids come from the client: org and feature scopes are pinned to the caller's org, group and course ids must
belong to it (`ScopeInOrg` is the tenancy gate; archived groups fail).

### `anonymiseGlobal`
The global board must not be a cross-tenant user directory; the real user id is never sent. Opt-in
`ui_prefs.leaderboard_name = on` shows name and picture, and is read per request (not the Redis profile cache) so
switching it off hides the name at once. Follow, friends, squads and head-to-head are not built (#552).

## models.go

### `AwardXPRequest`
`DedupeKey` (unique `(user_id, ref_key)`) makes an award once-per-user: `cp:<problem_id>`, `path:<topic_tag>`.

## repo.go

### `Repo.UpdateDailyStreak`
Days are cut in the user's timezone; `>=` because after a timezone change the stored day can be ahead of today.

### `Repo.GetCountForBadgeCheck`
Counts come from source tables, not `xp_events`, so solves from before XP existed still count.
ponytail: solves before migration 080 got no XP and are not backfilled; badges catch up on the next solve.
`early_bird` uses the user's timezone, falling back to UTC: `AT TIME ZONE` errors on a bad name.

### `Repo.GetUserRank`
Group scope has no ZIncrBy write path (an XP event does not know its subtrees), so rank is computed in Postgres.

### `groupStudentIDsSQL`
Archived sub-groups are skipped; mentors never count.

### `Repo.WarmLeaderboards`
Boards are replaced (DEL + ZADD in one MULTI), not merged: ZADD kept members whose XP was gone from Postgres (#794).

### `shareTiedRanks`
Equal XP shares a rank (1, 2, 2, 4).
ponytail: ties are merged within one page; a tie split across pages restarts at the row position. Pass the score of
the row before the page if boards ever show page 2 with ties.

## service.go

### `Service.AwardXP`
Reward failures are logged, never propagated: a reward bug must not break the primary action.
