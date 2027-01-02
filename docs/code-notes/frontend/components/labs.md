# frontend/components/labs

## active-labs-bar.tsx

### `ActiveLabsBar`
One active lab per user (`labs.Service.StartSession`). Seeded from the server so it survives reload. Hidden while
provisioning (the watcher's toast owns that) and on the session page or a lesson embedding that lab.

## clear-active-lab-session.tsx

### `ClearActiveLabSession`
Every ended session lands on the result page; `LabProvisioningContext` is seeded once and never refetched, so
this is the one place that clears the stale "running" entry.

## lab-container-workspace.tsx

### terminal tab
Keep it mounted (`invisible` + `inert`): unmounting tears down the WebSocket.

### `hasCluster`
Hides Resources and Validate on plain containers (backend `hasKubectl`).

### files tab
Re-list on every visit: the terminal changes files behind the tree.

## lab-fixed-console.tsx

### `reserveEdge`
Each panel registers its size in `lib/labs/dock-stack`, which pads the page via a CSS var on `<html>`.

## lab-preview-pane.tsx

### `useLabPreview`
Explicit port paths only for the sandbox port picker; single-port labs use `/preview/{token}/`.

## lab-provisioning-watcher.tsx

### `PROVISION_SAFETY_TIMEOUT_MS`
Must stay above backend `labs.ProvisionTimeoutSeconds` (180s).

### `isInlineHosted`
Lesson pages run their own readiness UI: sync status but never toast or redirect there. Keyed on
`currentPageLabId`, not the URL shape.

### `sessionId` effect
Keyed on session id, not status: its own `updateStatus` would re-run it and kill the timer.

### `EventSource`
Same-origin URL so the SameSite=Lax cookie is sent. `onerror` is not failure (auto-retry); the timeout is the
backstop.

### `handleStop`
The only way out of a hung provision.

## lab-quick-open.tsx

### `onKeyDown`
Capture phase so Ctrl+P beats Monaco.

## lab-terminal.tsx

### file drop
Inserts the path at the prompt; never auto-executes.

## lab-timer.tsx

### `suppressHydrationWarning`
Required: a `Date.now()` mismatch makes React regenerate the whole client tree and drop sibling state.

## lab-workspace-content.tsx

### `LabSharingBar`
Must live here, not on the full-screen page: lesson embeds use this too, and a learner must always see watch
requests and who is watching.

## sandbox-terminal-panel.tsx

### `MAX_SANDBOX_TERMINALS`
4: each is a bash plus WebSocket into a 1-CPU/512MB container. Inactive tabs stay mounted; unmounting kills the
shell.

## standard-lab-workspace.tsx

### `hideTaskChecklist`
Hosts listing tasks inline get verify state via `onVerifyStateChange` and carry their own Check buttons.

## mission-build-screen.tsx

### `PROGRESS_CEILING_PERCENT`
Progress is a time estimate capped below 100; only the real ready signal finishes it.
