# frontend/lib/finder

## fuzzy.ts

### `allowedTypos`

Words of 3 letters or fewer must match exactly, or "sql" would match "sum".

## scope-actions.ts

### `getFinderScopeAction`

Each source fails on its own, so one outage keeps the rest.

### `searchPaths`

Skipped without `content.paths`, whose 403 would redirect the page.
`ponytail:` filters the two whole lists here; add a backend `q` when the path catalog passes a few hundred.
