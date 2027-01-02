# backend/internal/presence

## handler.go

### `Handler.RegisterPublicRoutes`
Public by design; the per-IP budget is the `/api/public/` rate-limit rule, and id issuance has a daily limit.

## kind.go

### `package presence`
Knows nothing about paths: a feature registers a `Kind` and gets ping/stats, the hourly rollup and public MCP tools.
No personal data is stored; a guest is a random signed id.

### `ErrNotFound`
Unknown kind and non-public subject are indistinguishable. Every `Kind` method treats only public subjects as existing.

### `BucketOf`
The one progress-to-bucket rule; the page mirrors it for guests.

### `Clean`
Author text is sanitised before it reaches a model as tool output.

## service.go

### `MinLearners`
k-anonymity: below it no stats are shown or stored. `LearnerRetention` holds because the page pings at most weekly.

### `Service.Ping`
A signed-in visitor is counted by user id and gets no learner row. A Redis outage must not break the page.

### `Service.Online`
ponytail: no subject lookup (no DB hit per beat), so any ref gets a counter, bounded by length limits and the 150s
key expiry; add a Redis-cached Resolve if arbitrary refs become a problem. Stale members are pruned 1 beat in 10.

## rollup.go

### `Service.monthUnion`
PFCOUNT over several keys is a true union; summing days would count a repeat visitor many times.

### `Service.rollupSubject`
Yesterday is recounted for late pings, and last month while its HyperLogLog TTL lasts.

## signer.go

### `Service.issueID`
HMAC-signed so clients cannot invent ids to inflate counts or overwrite another guest.
