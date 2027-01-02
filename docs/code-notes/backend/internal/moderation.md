# backend/internal/moderation

## repo.go

### `var contentOrgQueries`, `var softDeleteQueries`
A new content type needs an entry in both (org lookup excludes soft-deleted rows) and in the
`content_reports.content_type` CHECK.

## service.go

### `func (Service) CreateReport`
The report's org comes from the content, not the caller; another tenant's id looks like a missing one.

### `func (Service) Resolve`
`removed` also soft-deletes the content, in a separate statement after the status update (not atomic).
