# backend/internal/platformaudit/auditapi

## handler.go

### `package auditapi`
Split from `platformaudit` (the writer everyone imports) because it needs the auth middleware: import cycle.

### `Router.RegisterPlatformRoutes`
Owner-only: the log records staff actions, so staff must not be its only reviewers.
