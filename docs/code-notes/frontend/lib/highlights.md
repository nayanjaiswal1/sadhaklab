# frontend/lib/highlights

## mark-html.ts

### `markHighlightsInHtml`

- Only `saved_for_revision` highlights are marked.
- Runs on text between tags only, so it cannot match inside an attribute or corrupt markup.
- Anchor: `position_start` = segment, `position_end` = 0-based occurrence within it (set in `use-highlight-flow.ts`).
  Older rows with `position_start === null` mark the first occurrence in the segment.
