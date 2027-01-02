# backend/internal/session

## cache.go

### `Cache`
Redis errors fall back to PostgreSQL, so an outage does not lock everyone out.

### `Cache.RevokeJTI`
Postgres first (survives a Redis restart), then Redis; a Postgres failure is returned so revocation is not claimed.

### `Cache.CheckSession`
Pipelined because it runs on every authenticated request. Access tokens without a familyID skip the family check.

### `Cache.checkFamily`
`SetNX`: a read that predates a revocation must not overwrite the published "ended".

### `Cache.EndFamilies`
Call after the revoking transaction commits. If the write fails a cached "live" lasts at most `cacheTTL`.

### `Cache.IsJTIBlocked`
Both stores failing means fail closed.

## revoke.go

### `revoke`
Every refresh-token revocation goes through this file. Under READ COMMITTED one UPDATE misses the replacement row a
concurrent refresh inserts, so revoke repeats until a fresh statement finds nothing live.
Lock the user row before any token row (as sign-in does) to avoid deadlock; `NO KEY UPDATE` leaves refresh free to
insert rows referencing the user.

### `RevokeAllTokens`
Does not end access tokens: also bump `users.session_version` (`RevokeUserSessions` does both), then invalidate the
version cache after commit.
