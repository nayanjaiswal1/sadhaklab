# backend/internal/leetcode

## client.go

### package
Two sources: public GraphQL (username only, LeetCode caps it at 20 recent accepted, dated) and
`/api/problems/all/` with the user's `LEETCODE_SESSION` cookie (every solve, undated, about 2 MB). The cookie goes to
leetcode.com in that one request and is never stored, logged or echoed.

### `sessionRe`, `slugRe`
`sessionRe` (JWT alphabet) stops a pasted value smuggling extra cookies or headers; `slugRe` filters upstream data
before it becomes a topic_tag. `usernameRe` is kept in step with `leetcode_accounts_username_check`.

### `newClient`
Never follow redirects: LeetCode answers a bad session with a login redirect, and the cookie must only reach the URL
we built.

## handler.go

### `const rateKeyPrefix, rateMax, rateWindow`
Link, sync and import share one per-user budget; every call that reaches LeetCode must spend it.

## service.go

### `AutoSyncPause`
Spaces the per-account auto-sync jobs (`jobs/handlers/leetcode_sync.go`) to stay a polite LeetCode client.

### `Service.Import`
The recent (dated) list must go before the full undated one: `MarkSolved` keeps the first copy of a slug, and the
dates put the latest solves into the revision schedule.

### `Service.save`
Imported solves award no XP (a full import would flood the leaderboard); they still count toward problem badges on
the next on-platform solve.
