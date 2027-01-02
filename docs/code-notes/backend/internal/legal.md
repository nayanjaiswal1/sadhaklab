# backend/internal/legal

## models.go

### `CurrentVersion`
Bumping it forces every user to re-accept on next sign-in. Deliberately no admin UI: a policy change is a deploy.
The policy text itself is frontend content.

## repo.go

### `Repo.RecordAcceptance`
Append-only audit trail: re-acceptance is a new row, never an update.

## routes.go

### `Router.RegisterRoutes`
The caller applies RequireAuth and RequireCSRF.

## service.go

### `Service.Accept`
The accepted version is always the server's `CurrentVersion`, never client-supplied.
