# backend/internal/contentpipeline/release

## read.go

### `func ReadArchive`
The archive is untrusted: regular files only, caps enforced while reading (gzip bombs), every file matched to the
manifest and the tree passed through `bundle.CheckTree`.

## release.go

### `package`
The digest is over the canonical manifest bytes, not the tgz (archive bytes are stable only per toolchain).
Consumers verify each file's sha256/size, then the manifest against the digest.

### `type Manifest`
`ImageDigest` is never invented; tag-only images are listed in `UnpinnedImages`.

### `func Build`
Rejects non-canonical input: fields that never reach SQL (solution_script, comments, ordering) would change the
digest without changing rows.

### `var localeRe`
Mirrors `module_translations_locale_check`.
