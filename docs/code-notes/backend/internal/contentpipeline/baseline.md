# backend/internal/contentpipeline/baseline

## baseline.go

### `package`
Extracts (id, hash of the VALUES tuple) of generated rows from rendered SQL; backs the frozen
`content/baseline-ids.json` oracle used by `mf drift` and the parity tests.
