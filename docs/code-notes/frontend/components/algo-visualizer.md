# frontend/components/algo-visualizer

## code-view.tsx

### `CodeView`
A transparent textarea sits exactly over the highlighted rows: any change to their layout must keep both aligned.

## live-preview-panel.tsx

### `kinds`
Classifies arrays by scanning every step: a variable may not exist in locals at step 0.

## result-console.tsx

### `ResultConsole`
Comparison/write/swap counts run up to the highlighted line, which has not executed yet.

## use-visualizer-state.ts

### `isEditableTarget`
Monaco's input is not reliably `e.target`, so also walk up to the editor container.
