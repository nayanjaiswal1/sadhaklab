# backend/internal/clienterrors

## handler.go

### `package`
Public endpoint for browser crash reports: scrub identifiers before logging, log one JSON line on stdout (for
Loki), raise a deduplicated alert.

### `const alertsPerHour`
Global cap across fingerprints, so a flood of distinct or crafted errors cannot fill admin inboxes.

### `func describeReactErrors`
Rewrites "Minified React error #N" so alerts read alone and carry no outside link. Add new codes to
`reactErrorMeaning`.
