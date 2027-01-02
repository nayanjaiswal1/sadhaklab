# frontend/lib/calendar

## types.ts

### Type re-exports

Wire shapes are canonical in `lib/server/calendar.ts`; boundaries lint forbids shared-lib depending on feature-lib, so
the dependency only points feature-lib -> shared-lib (type-only re-export).

### `CALENDAR_LAYER_OPTIONS`

`--ai` is deliberately unused: it is reserved app-wide for AI-generated content.
