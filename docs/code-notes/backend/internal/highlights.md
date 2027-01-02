# backend/internal/highlights

## models.go

### `type SourceType`

Assessments are deliberately not a source type: AI help during an exam is cheating.

## repo.go

### `func (Repo) InsertExplanation`

`ON CONFLICT` covers two cache misses racing: both call the LLM, the loser does not add a second row.

### `func (Repo) List`

The SQL join key re-implements `computeHash` (`service.go`); change both together. They differ today: SQL
`btrim` strips only spaces while Go `TrimSpace` strips all whitespace.

### `func (Repo) ExplanationGroups`

`column` is one of two names checked in the service, then quoted. `ponytail:` at most 100 groups; paginate if
models or sources exceed it.

## service.go

### `func computeHash`

The cache key includes `source_id` so the same word in two lessons gets separate, context-specific
explanations. The cache is shared by all users.
