# frontend/app/platform/orgs/[id]

## actions.ts

### org lifecycle
Suspend blocks every member, deletes nothing. Delete archives with a grace period (restorable). Restore lifts a
suspension or cancels deletion. Ownership transfer demotes previous owners to admin.
