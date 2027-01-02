# backend/internal/impersonation

## impersonation.go

### `package`

Read-only "view as user": `middleware.RequireAuth` serves the target's account and refuses every non-safe
method except `EndPath`. Start, end and expiry write `platform_audit_logs` in the same transaction as the
change, and the viewed user can list past sessions.

### `func (Store) Lookup`

Re-checks on every request: the actor owns the session and is still a super admin, and the target is still an
ordinary user. A nil result with nil error means a stale cookie, to be ignored.
