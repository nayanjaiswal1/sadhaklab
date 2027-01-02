# frontend/app/(app)/users

## actions.ts

### `bulkUpdateUserStatusAction`
No bulk backend endpoint for member status/removal: N single calls, each with its own permission check.

### `setAccountStatusAction`
Acts on the platform account (blocks all sign-ins, kills sessions). `updateUserStatusAction` only removes access
to this organization. Keep the UI wording distinct.

### `resetUserPasswordAction`
Triggers the self-service reset email; the admin never sees or sets a password.

## bulk-invite-form.tsx

### `BulkInviteForm`
Invites are emailed async with no per-invite progress, so success reports only queued and skipped counts.

## manage-roles-dialog.tsx

### `OWNER_SYSTEM_ROLE`
Follows the member's owner label; the backend refuses manual assignment.

### `hasManagePermissions`
Direct permission overrides need `manage_members` AND `manage_permissions` (they skip role curation); mirrors
the backend routes.

### `useEffect`
`open` is set externally by the `manageRoles` URL param, so Radix `onOpenChange` never fires to start the load.

## page.tsx

### `mergeUsers`
Joins two separately permission-gated fetches (members, users); either may be empty, leaving blank cells.

## user-row-controls.tsx

### `UserRowControls`
Shown only when the backend would accept the write: caller has `manage_members` and outranks the member.

## user-filters.tsx

### `UserFilters`
Filtering and sorting run in SQL so `total` and paging agree; the `role` param is the role NAME, not its id.

## user-table.tsx

### `UserTable`
Name+email stacks use `div`, not `p`: global `p` line-height blows out the gap.
