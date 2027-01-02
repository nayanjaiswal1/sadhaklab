# backend/internal/messaging

## handler.go

### `func (Handler) authorizeGroup`
Members, mentors (incl. ancestor mentors) or `messaging.moderate`. A group outside the caller's org is 404 for all.

### `func (Handler) DeleteMessage`
Uses the live permission set, not the JWT `org_role`, so a demoted moderator loses "delete any" at once.

## service.go

### `func (Service) React`
Org-scoped lookup: another tenant's message is not found.
