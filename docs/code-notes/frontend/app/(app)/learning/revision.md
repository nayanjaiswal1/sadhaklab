# frontend/app/(app)/learning/revision

## actions.ts

### `submitReviewAction`

quality: 0=Again, 1=Hard, 2=Good, 3=Easy.

### `saveReviewCapAction`

The backend replaces the whole learning object, so send the current one with only the cap changed.

## components/review/review-session.tsx

### Rounds

The due queue is split by the daily review cap so a long backlog never shows as one wall.

### `sameSource`

Multiple-choice distractors come only from the same source; mixed sources gave obviously unrelated options.

### Keyboard

The card takes focus and handles its own keys (no global listener); hence the oxlint a11y disable.
