# frontend/app/(app)/groups/[groupId]

## add-people-panel.tsx

### `onInteractOutside`

Non-modal so the top-bar search (`?q=`, which drives the list) stays usable.

## bulk-import-panel.tsx

### `goToProgress`

nuqs updates the URL shallowly, so force a server re-render to fetch the new job's status.

## group-breadcrumb.tsx

### `GroupBreadcrumb`

Renders the trail for all routes in the layout except tests/[testId], which needs the test title and draws its own
using the group name from group-name-context.

## invite-history.tsx

### `groupByJob`

Invitations group by batch_import job; ones without a job stand alone.

## layout.tsx

### `parentChain`

The flat group list includes the viewer's ancestors even without access to them.
