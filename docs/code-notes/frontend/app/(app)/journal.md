# frontend/app/(app)/journal

## actions.ts

### `mergeJournalEntriesAction` / `undoJournalMergeAction`

Merge deletes `otherId` in one backend transaction. Undo is single-level: it restores keepId's content and recreates
the removed entry under a new id.
