# frontend/app/(app)/learning/(hub)/subjects

## actions.ts

### `editSectionsAction`, `editKnowledgePointsAction`

Debounced edits go as one batch, applied in one server transaction.

### `setEventStatusAction`

scope=single with an occurrence start detaches that occurrence (a series rejects an outcome); the returned id may be a
new row.
