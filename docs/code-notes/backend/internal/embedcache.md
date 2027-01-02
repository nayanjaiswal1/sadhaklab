# backend/internal/embedcache

Used by course recommendations and `mcpconnect/related.go` (own candidate query, shares `ContentHash`/`Cosine`).

## embedcache.go

### `Cache.Vectors`

Only rows whose (model, dims, text) hash changed are embedded. A nil cache or embedder returns `ErrUnavailable` so
callers fall back without their own config check.
