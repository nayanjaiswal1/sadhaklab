# backend/internal/gitlabaccess

Separate from `gitlab` so that `orgs`, `scim`, `authz` and `privacy` can use it without an import cycle.

## gitlabaccess.go

### `func SyncTx`
Call it in the transaction that changes the membership, so the change and the queued job commit together. GitLab itself
is called only by the `gitlab.sync_members` job. Rows of teams without a repository have nothing to revoke: a removal
deletes them. `Active` restores only what a suspension took and only while both the membership and the account are active.

### `func SyncAllTx`
For changes to the account itself (platform suspension, erasure). Erasure must call it before the GitLab connections are
deleted.
