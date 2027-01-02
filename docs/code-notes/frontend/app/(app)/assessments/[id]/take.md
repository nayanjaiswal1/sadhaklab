# frontend/app/(app)/assessments/[id]/take

## actions.ts

### `runCodeAction`

Runs visible sample cases only, never hidden ones; grading happens only through `submitAttemptAction`.

### `recordEventAction`

The response's auto_submitted=true means the server force-submitted the attempt.

## page.tsx

### `TakeAssessmentPage`

Starts/resumes server-side; the question payload is already stripped of answer keys.
