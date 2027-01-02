# backend/internal/contentpipeline/lint

## lab.go

### `var dangerousKeys`
lab.yaml is strictly decoded so these cannot be expressed today; named rejection keeps it so if a passthrough
appears.

### `func checkLab`
Tenant rules mirror `verify.VerifyBundle` statically; keep them in step.

## lint.go

### `package`
Static check only, never executes (behaviour is `mf verify`). Used by `mf build`, `mf lint` and tenant ingest
(`contentrelease`, `Profile.Tenant`).

### `func isMarkupFile`
Starter files are deliberately not scanned: security labs plant fake secrets there.

## markup.go

### `var imageHosts`
Other external images leak the reader's IP.

### `func checkQuiz`
Only student-visible text: XSS lessons legitimately put payloads in test_cases and starter_code.

## secrets.go

### `var placeholders`
Dummy values the first-party labs plant on purpose are allowed. Findings are redacted.
