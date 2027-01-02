# frontend/lib/algo-visualizer/core

## ast.ts

### `Stmt`

Every language front-end must produce these nodes; adding a language never touches `interpreter.ts`.

## auto-driver.ts

### `withDriver`

Custom code with no call would run to nothing, so a driver calling the first method or function is appended.

## format-code.ts

### `formatCode`

Whitespace only. Python keeps its structure (rescaled to 4 spaces) and rows inside triple-quoted strings are string
content, left untouched.

## interpreter.ts

### `callFunction`

`ponytail:` defaults are evaluated per call in the caller's frame (Python evaluates once at def time).

## types.ts

### `floorMod`

Python `%` floors toward -infinity; JS `%` truncates toward zero.
