# frontend/components/habits

## daily-habit-wheel.tsx

### `cellsForHabit`
All cadences share one day-of-month angle grid; `habit-grid.tsx` uses the same mapping.

### geometry
Ring thickness is fixed and the radius grows with habit count. The canvas is symmetric around `CENTER_X`: a
negative-margin recentre clipped labels on narrow screens.

### `hasPlayedIntro`
Module flag: `key={month}` remounts the wheel, which would replay the intro each month.

### `SEAM_OVERLAP`
Wedges overlap slightly; exact edges leave anti-aliasing seams (`crispEdges` looked worse).

### `editable`
Gates only recolor/delete. Checking a habit off must always work on interactive cells.

## habit-board.tsx

### `wheelEditable`
No UI sets it; `?edit=true` is a manual override.

### `handleToggle`
Rollback undoes only this click's delta; later clicks may already sit on top.

### `handleSaveMetadata`
Saving an entry also checks the habit off server-side (`UpsertCompletionMetadata`); mirror it locally.

## habit-grid.tsx

### `HabitGrid`
Limit: typed entry forms open for today only.

## habit-grid-row.tsx

### `createdOn`
Periods that ended before the habit existed are not misses.

## habit-print-export.tsx

### `HabitPrintExport`
Scales with `zoom`, not `transform` (transform keeps the old box for pagination). Stays mounted off-screen, not
`display:none`, or Recharts prints blank. The grid adjusts row height before zooming to match page proportions.

## habit-print.css

### rules
Apply outside `@media print` too: the `beforeprint` handler measures this subtree to compute zoom.
ponytail: dark theme prints the dark palette; add a print-only light token override if users need it.

## wedge-path.ts

### `round`
2 decimals: full-precision `Math.cos/sin` differs between SSR and browser and causes hydration errors.
