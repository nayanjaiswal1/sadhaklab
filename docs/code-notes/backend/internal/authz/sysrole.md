# backend/internal/authz/sysrole

## sysrole.go

### `package`
The single writer keeping `user_roles` in step with `org_members.role`: every membership insert or label change
calls `Sync` in the same transaction. A leaf package (pgx only) because authz imports auth, which calls it.

### `const OwnerRole`
Held only by label `owner`, on top of `tenant_admin`; carries `admin.manage_security`.

### `func Sync`
Revokes only roles mapped from the previous label; custom and RBAC-assigned roles stay. `prevLabel ""` = new
membership. Idempotent.
