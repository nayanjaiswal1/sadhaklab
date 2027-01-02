# frontend/lib/library

## actions.ts

### `listLibraryItemsAction`

A server action (not `apiGet`) because the picker searches interactively.

### `CoursePickerOption`

Course pickers call the backend directly: importing `lib/courses/*` is a boundaries-lint violation.

## types.ts

### `LibraryKind`

Mirrors `backend/internal/library` (see `docs/learning/courses.md`).
