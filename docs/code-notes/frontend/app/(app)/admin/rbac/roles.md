# frontend/app/(app)/admin/rbac/roles

## actions.ts

### `bulkDisableRolesAction`

No bulk endpoint exists; it fans out over the single-role endpoints.

## role-actions-menu.tsx

### `RoleActionsMenu`

Disabling removes the role's grants from every assigned member, so it is confirmed; enabling is not.

## role-filters.tsx

### `RoleFilters`

Filtering is client-side because roles are a small bounded set (unlike users).
