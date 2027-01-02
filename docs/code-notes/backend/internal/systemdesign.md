# backend/internal/systemdesign

## diagram.go

### `boxesOnBoard`
The model sees existing boxes only as aliases (`board1`); it never sees or invents Excalidraw element ids.

### `parseDiagram`
The model's reply is untrusted and is filtered here. The model gives no positions; the browser lays out.

## repo.go

### `Repo.ListBoards`
Paged by question so one question's attempts are never split. Text bound to a box and icon lines are not counted.

## service.go

### `Service.getQuestion`
Doubles as the authorization boundary (org-scoped, `system_design` only): every entry point must go through it.

### `Service.SaveScene`
Autosave path on every debounced change: keep it a single UPDATE with no module lookup.

### `Service.Draw`
The diagram is not stored here; it joins the scene when the board autosaves.
