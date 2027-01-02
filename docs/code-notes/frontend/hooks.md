# frontend/hooks
## use-debug-check.ts
### `submitWithTimeout`
Server actions can throw or never settle on a hung proxy; both must end as a retryable error, never a stuck spinner.
### `useDebugCheck`
POST /submit: 429 carries the cooldown Retry-After, 503 means grader at capacity, 410 deadline passed (completed or
expired). `isChecking` is a plain flag so it paints on click; a second `check()` joins the running one.
## use-debug-session.ts
A server-side reset bumps `resetNonce`, used as the workspace key so all state restarts.
## use-finish-lab.ts
### `useFinishLab`
An already-ended session counts as success.
## use-gated-form.ts
For org actions the platform may hold for approval (saved / sent for approval / already waiting).
## use-grid-row-reveal.ts
Grid rows live in a shadow DOM (getElementById cannot reach them), so jumps go through a reveal request.
## use-highlight-flow.ts
### existing-highlight match
Match by position first (repeated sentences), preferring one saved for revision; rows with `position_start === null`
match on text only. Re-highlighting updates the row instead of creating a duplicate.
## use-ide-frame-load.ts
### `useIdeFrameLoad`
A no-cors probe runs before mounting the iframe (an error page also fires `load`); HTTP status is unreadable, so only
network failures are caught. The IDE sometimes loads blank, so a missing load event reloads with backoff, then a button.
## use-lab-files.ts
### `useLabFiles`
create/rename/delete are optimistic and roll back with `loadFiles()`. This hook is the sanctioned place for the extra state.
## use-lab-hint.ts
### `useLabHint`
POST .../hint always advances a level (no re-fetch), so revealed text is kept for the page session. The server's
`hints_used` is authoritative (an idempotent replay returns a held level).
### `idempotencyKey`
Same key for every click at the same level, so a double submit never consumes two levels.
## use-lab-ide.ts
### `useLabIde`
`ideUrl` is fixed after the first mint so the IDE never reloads; cookie renewal uses a hidden iframe on the preview
entry flow ending at `/__mf/preview-auth` (204).
### `popOut`
Opens the tab synchronously (popup blocker) and mints a fresh token: stored ones may be past the 5-minute lifetime.
## use-lab-navigation-guard.ts
beforeunload plus a trapped history entry keep the student in an active lab; no framework equivalent exists.
## use-lab-ports.ts
### `useLabPorts`
Polls every 15s only while the tab is visible: the backend resumes a paused container on every poll, so background
polling would defeat idle-pause.
ponytail: each poll is one exec in the sandbox, so a new port takes up to 15s to show; a push from the image would fix both.
## use-lab-preview.ts
`refresh()` re-mints the token: the document request re-sets labproxy's preview cookies that route absolute-path assets.
## use-lab-resources.ts
Refresh on demand only, no watch/stream.
## use-lab-terminal.ts
### `TTYD_INPUT`
ttyd protocol: first client message is unprefixed JSON auth/size (no pty until then); later client frames are prefixed
'0' input, '1' resize; server frames '0' output, '1' title, '2' preferences.
### `containerNode`
Node in state, not useRef: LabTerminal is dynamic(ssr: false), so the div appears after the first render.
### `connectWS`
Mint a new token for every attempt (5-minute lifetime); it goes in Sec-WebSocket-Protocol, not the URL (audit M-20).
A 4xx mint is final; network/5xx back off. Session-gone codes clear the session in all tabs.
### `isCurrent`
close() is async: without the identity check a stale onclose marks the new socket disconnected and opens a duplicate.
### retry budget
Refilled only by the first output frame, so an accepted-then-refused upgrade cannot retry forever.
### `attachCustomKeyEventHandler`
Return false for Ctrl/Cmd+V, else xterm sends ^V and cancels the native paste.
### `new Terminal`
xterm needs literal hex; keep in sync with the `--terminal-*` tokens in globals.css.
## use-lab-verify.ts
### `isLanguageLocked`, `selectTask`
A lab with a language is locked to it (verification scripts are written for it). `selectTask` is memoized for consumers'
effect deps.
## use-mission-activity.ts
Reports tab-away time and page pastes; IDE-frame file opens and inserts are captured in the sandbox
(backend/internal/labs/activity_capture.go). Retry queue is capped at `MAX_QUEUED_EVENTS`.
## use-mission-clock.ts
### `useMissionClock`
The server only accepts a Check started before the deadline, so auto-submit fires early
(`MISSION_AUTO_SUBMIT_LEAD_SECONDS`), compared against the real clock, not the rendered value.
## use-page-visit-tracker.ts
ponytail: visit counts are best-effort; a failed batch is dropped, no retry queue.
## use-reveal-row.ts
A collapsed group has no row in the DOM, so open the group before scrolling to `#path-row-<id>`.
## use-writeup-review.ts
AI review of INCIDENT.md, capped at 3 per session (`exhausted`).
## use-lesson-player.ts
Swapping `src` restarts the video, so position/speed/playing are kept in a ref and restored on `loadedmetadata`. The
signed URL renews only while playing; an error right after a fresh URL shows retry instead of looping.
## use-lesson-video-manager.ts
Upload uses XHR (lib/courses/upload-video.ts) because fetch has no upload progress.
