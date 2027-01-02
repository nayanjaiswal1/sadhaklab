# frontend/components/labs/kinds/debug

## debug-debrief.tsx

### `apiGet`
A debrief failure must never fail the result page.

## debug-finish-bar.tsx

### `DebugFinishBar`
The course module is already credited when required tasks pass; Finish ends the session and unlocks the debrief.

## debug-ide-frame.tsx

### `DebugIdeFrame`
`src` is fixed after the first token mint so VS Code never reloads; a hidden iframe renews the origin cookie.
The IDE sometimes loads blank, so retries use a fresh-token URL.

## debug-main.tsx

### `DebugMain`
Both panes stay mounted (`forceMount`) so switching tabs never reloads VS Code or the app.

## debug-workspace.tsx

### `DebugWorkspace`
A server-side reset bumps `resetNonce`, which remounts the body to clear state.

## lab-markdown.tsx

### `LabMarkdown`
Lab-authored markdown: raw HTML stays escaped.
