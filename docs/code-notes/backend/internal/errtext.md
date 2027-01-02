# backend/internal/errtext

Keyed by file and declaration. Update the entry when you change the code it describes.

## errtext.go

### `package`

The one place an error becomes text for a client. kit's `httputil.DomainErrorWriter`
sends `err.Error()` when an `ErrSpec` has no `Message`, which put text such as
"coupons: invalid input: ..." on screen. A package whose specs leave `Message` empty
must use `errtext.DomainErrorWriter` (or `WriteDomainError`) instead.

### `func Client`

Text safe for an MCP client: argument, scope and permission errors stay readable so the
model can correct itself; database, network and timeout errors collapse to a generic
message. They are already logged server-side.

### `func Message`

Message is the sentence after the sentinel, so wrapping context in front of it never
shows. Category sentinels ("invalid ...", "forbidden", "conflict") show only their detail;
a sentinel that already reads as a reason is shown itself. Write `%w: reason`, not
`reason: %w`: text before the sentinel is dropped.

### `func WriteDomainError`

When a client sentinel wraps a database, network or timeout cause, the fallback message is
sent and the cause is logged.

### `var internalPrefixes`

Package names stripped from the text. `mcpconnect` has a test that fails when a package it
imports is missing here.
