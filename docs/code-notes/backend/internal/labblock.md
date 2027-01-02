# backend/internal/labblock

## issue.go

### `package`
Leaf package shared by `labkinds` and `labauthor`; it must import neither.

## manifest.go

### `TextKinds`
The only block kinds an org instructor may author: rendered as text, never executed (trust boundary). All
other kinds are repo-only.

### `CheckSection`
Probes are the image's root-owned library chosen by probe kind; a block supplies parameters, never probe code.

### `ParseManifest`
Strict: unknown fields are errors, so a typo cannot silently drop content.

## recipe.go

### `BlockRef`
A recipe pins an exact `lab_block_versions` row; a block update changes nothing until the author takes it.
