# frontend/components/labs/kinds

## workspace-registry.ts

### `LAB_KIND_WORKSPACES`
New lab kind: add an entry here, its block in `LabKindBlocks`, its debrief in `debrief-registry.ts` (server-only,
hence separate) and, if browsable, `lib/labs/kinds/catalog.ts`. `LabWorkspaceContent` does not change.

### `LAB_KIND_MISSION_WORKSPACES`
Used when `org_settings.labs.debug_ui = "new"` (sent as `lab_ui`); they bring their own top bar.
