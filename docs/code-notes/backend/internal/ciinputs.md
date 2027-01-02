# backend/internal/ciinputs

## inputs_test.go

### `func TestBackendTestInputsCoverOutsideReads`
A backend test reading a file outside `backend/` must be covered by `scripts/backend-test-inputs.re`, or CI will
skip the tests when that file changes.

### `func TestCheckerIDSources`
`scripts/checker-id.sh` must list everything that can change a lab verdict, and not the cache migration.
