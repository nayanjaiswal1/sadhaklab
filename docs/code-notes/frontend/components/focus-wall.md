# frontend/components/focus-wall

## category-tabs.tsx

### `CategoryTabs`
Data loss: deleting a category with notes must ask to move or delete them. Built-ins cannot be deleted.

## focus-wall-canvas.tsx

### `canvasWidth`
Sized from all notes, not the filtered ones, so filtering does not move the board. A spacer tracks the zoomed
size because `transform: scale` does not grow the scroll area.

### red thread
Known limit: it does not follow a note mid-drag (the drag mutates style, not state).

## focus-wall-page-content.tsx

### `standalone`
Shared by `/focus-wall` and `/now/focus-wall`; the flag only changes sizing math for each shell.
