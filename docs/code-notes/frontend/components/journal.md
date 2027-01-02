# frontend/components/journal

## journal-entry-card.tsx

### `isTask`
A completed What Now? task projected onto its day, not a journal row: read-only, not mergeable.

## journal-entry-form.tsx

### `todayLocalISODate`
Local date, matching the backend `entry_date` `2006-01-02`.

### `onContentBlur`
AI suggestions only fill a new entry with empty fields; never overwrite user input.

## journal-markdown.tsx

### `components`
Global element styles are lesson-page scale, so cards render their own. Tables use `overflow-x-auto`, not
`.table-responsive` (its min width forces needless scroll).

## use-journal-merge.ts

### `useJournalMerge`
Merge is destructive (the other entry is deleted, in one backend transaction). Ctrl+Z undoes only the last merge.

## use-journal-structure.ts

### `useJournalStructure`
AI output only prefills the form; nothing saves until the user hits Save.
