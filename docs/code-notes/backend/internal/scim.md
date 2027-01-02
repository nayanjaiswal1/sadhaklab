# backend/internal/scim

## types.go

### `package scim`
Each org has one bearer token and every query is scoped to its org. Deprovisioning suspends, never deletes.

### `maxInlineMembers`
ponytail: a group with more students than this shows only the first ones; the IdP's idempotent re-adds are harmless.

## audit.go

### `writeAudit`
Runs in the caller's transaction: a change that cannot be recorded is not made. IdP calls have a nil actor.

## filter.go

### `filterEq`
Only `<attr> eq "<value>"` is supported. A malformed id becomes a sentinel that matches nothing but keeps the uuid
cast valid.

## groups.go

### `groupRow`
A SCIM Group is a flat org group; members are its students only, mentors and leads are never touched. IdP-created
groups are roots; delete archives the subtree.

### `Service.UpdateGroup`
Order is clear, replace, add, remove, so "remove all, add X" in one PATCH leaves X. Removing a non-member is a no-op.

## handler.go

### `Root`
Mounted outside `/api` on the public router: IdPs take one base URL and append `/Users`, `/Groups`.

### `Handler.listGroups`
`excludedAttributes=members` lets IdPs skip large member arrays.

## patch.go

### `parseBool`
Entra sends "False" and capitalised ops ("Add"). Unmanaged attributes are ignored, not rejected: IdPs send them on
every sync.

## tokens.go

### `Tokens.Issue`
Revoke and create in one transaction: never two live tokens or none. Only the hash is stored.

### `Tokens.Authenticate`
Revoked tokens and tokens of non-active orgs are rejected. `lastUsedEvery` throttles `last_used_at` writes.

## users.go

### `requireVerifiedDomain`
Without it a token could pull any platform user into the org by email.

### `seatAvailable`
Locks the org row to serialise concurrent activations against `seat_limit`.

### `Service.CreateUser`
Links an existing platform user; a removed member returns as a learner, so stale cached permissions are dropped.

### `Service.UpdateUser`
`users.name` / `users.email` belong to the person: changed only while this is their sole membership. Suspension
retires existing tokens.
