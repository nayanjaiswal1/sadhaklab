# frontend/lib/algo-visualizer

## highlight.ts

### `tokenizeLine`

A regex tokenizer on purpose: two small keyword sets do not justify a highlighting library.

## core/types.ts

### `OpCounts`

A swap written with a temporary variable counts as writes only; `swaps` is just `a[i], a[j] = a[j], a[i]`.
