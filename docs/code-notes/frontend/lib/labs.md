# frontend/lib/labs

## catalog-params.ts

### `displayTitle`

Catalog titles are stored as "Lab: <scenario>".

## dock-stack.ts

### `setDock`

No-op when unchanged, so safe to call every render. Totals are published on `<html>` as `--lab-console-bottom` /
`--lab-console-right`.

## files.ts

### `LAB_FILE_DRAG_MIME`

Namespaced so drop targets ignore files dragged from the OS or other tabs.

## ide-token-store.ts

### `createIdeTokenStore`

labproxy preview tokens live 5 minutes; refreshed every 4. `first` never changes so VS Code never reloads; `latest`
feeds the cookie-refresh iframe and pop-out. Only a failed first mint is fatal.

## preview-url.ts

### `buildLabPreviewUrl`

labproxy validates the token, then redirects to the per-port preview origin where it becomes a host-only cookie
(`backend/cmd/labproxy/preview.go`).

### `LAB_IDE_PATH_MODE`

For hosts without wildcard preview DNS (e.g. Tailscale): the IDE is served on the main origin at
`/ide/{sessionId}/{port}/` (`cmd/labproxy/ide_path.go`).

## provisioning-context.tsx

### `currentPageLabId`

Lets `LabProvisioningWatcher` tell "this page's inline UI covers the tracked session" from "a different lab is embedded
here"; the pathname alone cannot.

### `LabProvisioningProvider`

Seeded server-side from the first active session so a running lab survives refresh. Ending a lab in one tab is broadcast
so other tabs do not keep a dead terminal. Holds one session only, although paid tiers may allow more concurrently
(`lab_sessions_concurrent`).

## start-with-queue.ts

### `startLabSessionQueued`

A full free pool answers 429 `lab_capacity_reached` with `Retry-After`: wait and retry up to `MAX_ATTEMPTS`.

## terminal-options.ts

### `minimumContrastRatio`

Lifts dim grey (brightBlack) output that is unreadable on the dark panel.

## terminal-retry.ts

### `CLOSE_CODE_BASE`

labproxy refuses after the WebSocket upgrade with close code 4000 + HTTP status (`closeCodeBase`). Final codes are not
retried; a 4xx from token minting is a refusal, network or 5xx is transient.

## use-lab-readiness.ts

### `PROVISION_SAFETY_TIMEOUT_MS`

Must exceed `labs.ProvisionTimeoutSeconds` (180s): nested-Docker labs on a proxied-socket host run a doomed scoped
attempt before the privileged retry.

### `useLabReadiness`

EventSource must be same-origin `/api/...` or the SameSite=Lax cookie is not sent. Connection errors are transient
(the browser retries); only the safety timeout is a hard failure. `lab-provisioning-watcher.tsx` mirrors this.
