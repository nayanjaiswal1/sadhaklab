# backend/internal/authz

## admin_repo.go

### `func requireOrgMembership`
Every admin write scoped to a tenant must call it first: the UPDATE/INSERT has no membership join, so an admin
could otherwise target any platform user by ID.

### `func (AdminRepo) SetUserStatus`, `SetAccountStatus`
`SetUserStatus` requires membership of the caller's org. `SetAccountStatus` is for platform staff, without that
check; its `onChange` runs in the same transaction (atomic audit row), even when the status did not change.

### `func (AdminRepo) SetMemberStatus`
Suspends one org membership only; the actor must strictly outrank the target unless owner. Sessions are revoked,
and on suspend also that org's MCP connections.

### `func (AdminRepo) setUserStatus`
The only writer of `users.status`. One transaction with `FOR UPDATE`; `session_version` bumps only on a real
change, and refresh tokens are revoked so a later restore cannot revive old sessions.

## admin_service.go

### `func (AdminService) requireOwnerForAdminGrant`
Only an owner may hand out `permissions.owner_only` codes; otherwise an admin could mint a peer admin through RBAC.

### `func (AdminService) requireNotOwnerRole`
The `org_owner` role follows the member label (`authz/sysrole`) and is never assigned through RBAC.

### `func (AdminService) requireOutranks`
Mirrors `orgs.outranks`. Acting on oneself is allowed because `requireHolds` still bounds grants. A failed role lookup
refuses the change; "no such member" and "could not read" must stay different (`middleware.LookupOrgRole`).

### `func (AdminService) requireHolds`
Nobody may hand out a permission they do not hold.

### `func (AdminService) audit`
The mutation is already applied, so a failed audit write is retried once and logged, not returned.

### `func (AdminService) SetUserStatus`
A platform super_admin changes the global account status; anyone else only suspends or restores membership of
their own org. Never on oneself.

### `func (AdminService) logCacheFlush`
A failed flush does not fail the committed change; the stale entry lives at most `cacheTTL`.

### `func (AdminService) requireNotLastOwnerAdmin`
Keeps at least one active owner holding `tenant_admin`. A failed role lookup refuses the change.

## audit_repo.go

### `func (AuditRepo) Write`
A non-UUID entity id (compound `userID/roleID`) leaves `target_id` NULL and goes to
`after_state.original_entity_id`.

### `func (AuditRepo) List`
Membership changes are logged against `org_members.id`, not the user id.

### `func (AuditRepo) ListSecurityEvents`
`auth_events` has no org column: the caller must first confirm the user belongs to its org.

## cache.go

### `func (Cache) Invalidate`
Deletes the Redis entry and publishes `rbac:invalidate`; nothing in the backend subscribes to it.

## handler_admin.go

### `func (Handler) HandleListRoles`
A `view_members`-only caller gets role ids and names (Users page filter), not permissions or flags.

### `func (Handler) HandleGetRole`
Same 404 for missing and other-org roles, to prevent probing.

## handler_me.go

### `func (Handler) HandleGetMyPermissions`
Wiki and Workspaces are invite-only: this endpoint adds their codes for any active or invited project member.

## middleware.go

### `func RequireOrgCtxPermission`
For routes acting only on the org `RequireOrgMember` resolved (`{id}` or `X-Org-Id`); the JWT org is irrelevant.
Must be chained after it.

### `func guard`
If `RequireOrgMember` resolved another org than the JWT's, `RequirePermission` needs the code in both, or an admin
of org A could act on org B.

## repo.go

### `func (Repo) GetEffectivePermissions`
Reads `acting_permissions`: `effective_permissions` narrowed to the member's active role when the org's
`role_switch` flag is on.

### `func (Repo) OrgPermissionHolders`
Reads `effective_permissions` (ignores the active role): the recipient list for "who may act on this in the org".

## role_matrix_db_test.go

### `func TestSystemRoleMatrix_Golden`
A migration changing system-role grants must update `testdata/role_matrix.golden.json`
(`UPDATE_GOLDEN=1 go test -run TestSystemRoleMatrix_Golden ./internal/authz`) and `docs/core/rbac.md`.

## routes.go

### `func (Handler) RegisterRoutes`
Direct per-user grants need both `manage_members` and `manage_permissions`: they bypass role curation. Status
changes need `manage_members`, not `view_members`.

## uuid.go

### `func isValidUUID`
The package's one UUID check: audit writes and permission-id lookups must agree on it.
