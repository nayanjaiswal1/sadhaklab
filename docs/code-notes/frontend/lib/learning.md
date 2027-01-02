# frontend/lib/learning

## notebook.ts

### `NOTEBOOK_VIEWS`, `SECTION_KINDS`, `MAX_TITLE`, `MAX_SECTION_OPS`

Mirror `backend/internal/knowledge` (views, groups, `DefaultPrefs`, `SectionKinds`, rune limits, ops cap).

### `hasDate`

The backend sends a missing date as null or Go's zero time (`0001-01-01...`).

### `routeParam`

Next 16 passes dynamic params still URL-encoded when they hold an encoded slash ("AI / LLM" 404ed): decode once,
leaving invalid percent-encoding as is.

## use-notebook-prefs.ts

### `newSaver`

The endpoint takes both fields, so a send fills in the unchanged one from what the account holds.
