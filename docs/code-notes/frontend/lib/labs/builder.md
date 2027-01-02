# frontend/lib/labs/builder

## actions.ts

### `saveRecipeSpecAction`

Optimistic concurrency: 409 when someone else saved first.

## build.ts

### `currentVerifiedBuild`

Only a build that verified the composition as it is now is publishable.

## library-params.ts

### `BLOCK_KIND_OPTIONS`, `BLOCK_STACK_OPTIONS`

Mirror `DebugKind.BlockKinds()` plus the shared preset kind, and `labblock.Stacks`.

## options.ts

### Option sets

Mirror `labblock.ChainMasks`/`ChainCompounds`, `labblock.TextKinds` and labauthor `hintLadderLen`.

### `FAULT_POOL_OPTIONS`

Pool names are fixed so recipes cannot invent unbounded ones.

## server.ts

### `requireLabAuthor`, `canManageBlocks`, `isPlatformAdmin`

The API enforces these too. Managing text blocks needs both compose and manage_blocks; only the Platform owner (not
staff) may yank block versions and import labsets.

## spec.ts

### `withoutBlock`

Faults chained after the removed one are released: a chain to a missing fault is invalid.

## text-blocks.ts

### `MAX_TEMPLATE`

Mirrors labauthor `maxTemplateLen` / `maxLadderItem`.

## types.ts

### Wire types

Mirror the Go JSON tags of `backend/internal/labauthor` and `labbuild`.
