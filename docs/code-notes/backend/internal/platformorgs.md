# backend/internal/platformorgs

## service.go

### `package platformorgs`
Mutations are super_admin-only and audited in the same transaction. Suspend and delete never remove data; the org is
only blocked at the request gate (`middleware.RequireActiveOrg`, `RequireOrgMember`) until restored.

### `hold`
A suspended org that is then deleted keeps its original restore target.

### `Service.ScheduleDeletion`
Ends the subscription in the same transaction (`ending.AccountTx`) because a blocked org has nobody to cancel it;
Suspend is temporary and leaves billing alone.
Locks org then subscription, a webhook locks the other way: on a deadlock Postgres rolls one back, the gateway
resends, and deleting again is safe.
ponytail: nothing purges rows when the grace ends; add a sweep over idx_organizations_delete_after once a
data-erasure policy for tenant content exists.

### `Service.TransferOwnership`
Keeps exactly one owner: promote first so the org is never ownerless (the last-owner trigger would refuse).
