# backend/internal/impersonation/impersonationapi

## routes.go

### `package`

Separate from `impersonation` because the auth middleware imports that store and these routes import the
middleware.

### `func (Router) end`

While viewing, `claims.UserID` is the target, so the actor comes from `claims.ViewAs`. The cookie is cleared
even when the session is already gone, so the browser cannot get stuck in the view.
