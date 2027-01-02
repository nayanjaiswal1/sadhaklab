# frontend/lib/workspace

## items-actions.ts

### `revalidateItem`

The item page is keyed by item key (PAY-12) but actions get the uuid, so only board and list are revalidated; item-page
callers call `router.refresh()`.

### `searchWorkItemsAction`

Reads exposed as actions because `apiAction` never throws, which debounced client search needs.

## items-constants.ts

### `PARENT_TYPE_OPTIONS`

Derived from `HierarchyRules` (backend/internal/workspace/statemachine.go); change together.

### `TRANSITION_NEEDS_REASON`

Mirrors `service_execution.go`: these need a reason, and `blocked` also needs a blocker item.

## phase5-actions.ts

### `exportWorkspaceCSVAction`

The export streams `text/csv`, not a `{data}` envelope, so it fetches itself with `baseURL()`/`authHeaders()`.

## project-server.ts

### `getProjectOr404`

Only missing or forbidden is a 404; an outage must reach `error.tsx`.

## project-types.ts

Mirrors `backend/internal/gitlab/models.go`.

### `status: string;`

GitLab pipeline status is deliberately not a union: the backend has no CHECK, so new GitLab values pass through.

### `ProjectOriginalityMatch`

Pairs at or above `originalityMatchThreshold` (originality.go); `team_b_id` null = match against the template project.

## server.ts

### `getPublicWorkspace`

`revalidate: 0`: seats left and deadline must never be stale or shared across tokens (the backend sends `no-store`).

## types.ts

Mirrors `backend/internal/workspace/models*.go`. `PROJECT_STATUS_NEXT`, `ITEM_STATUS_NEXT` (task/bug/subtask only) and
`ITEM_CHILD_TYPES` copy `statemachine.go`; change together.
