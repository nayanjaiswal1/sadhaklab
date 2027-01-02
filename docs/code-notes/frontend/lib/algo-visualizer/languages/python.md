# frontend/lib/algo-visualizer/languages/python

## lexer.ts

### `TRIPLE_QUOTED`

The lexer is line-based, so docstrings collapse to `""` while keeping their newlines to preserve line numbers.

## parser.ts

### Class bodies

Class-level attributes, annotations and docstrings are parsed, not executed.
