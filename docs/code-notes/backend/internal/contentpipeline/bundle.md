# backend/internal/contentpipeline/bundle

## bundle.go

### `package`
Lossless canonical <-> folder converter; layout is visible in `FromCanonical`. Every entity keeps its id_key as
`stable_key`, so ids and hashes never change. `solution/` scripts are never shipped. `Document.Path` is not kept.

### `var quizOpts`
Quiz zero scalars and explicit `options: []` are kept: they differ from absent.

### `func ToCanonical`
Every file must be consumed: an unrecognized file is an error.

## bundle_test.go

### `func TestBundlesAreCanonicalAndLossless`
Committed bundles must be in canonical form (rewriting them yields the same files).

## check.go

### `func CheckTree`
The trust boundary for untrusted trees: clean relative paths, size caps, no `manifest.json`. Dot segments are
allowed only in lab starter files, which are never written on the host.

## dir.go

### `func ReadDir`
Rejects symlinks and special files; caps apply before reading.
