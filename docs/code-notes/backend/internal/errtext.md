# backend/internal/errtext

## errtext.go

### package

The one place an error becomes client text. kit's `httputil.DomainErrorWriter` sends `err.Error()` when an `ErrSpec`
has no `Message`; such packages must use `errtext.DomainErrorWriter` or `WriteDomainError`.

### `Client`, `WriteDomainError`

Argument, scope and permission errors stay readable; database, network and timeout errors collapse to a generic
message (logged server-side).

### `Message`

Text before the sentinel is dropped: write `%w: reason`, not `reason: %w`.

### `internalPrefixes`

Package names stripped from text; an `mcpconnect` test fails when an imported package is missing here.
