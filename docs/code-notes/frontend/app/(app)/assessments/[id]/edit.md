# frontend/app/(app)/assessments/[id]/edit

## assign-action.tsx

### `AssignAction`

Group selection lives in the `selected` URL param, shared with groups-panel.tsx.

## edit-assessment-settings-form.tsx

### `toScopeValue`

The real course link is `course_modules.assessment_id` (`courseLinkJoin` in backend/internal/assessment); parent_type
on the assessment is cosmetic and the backend nulls parent_id, so switching scope is safe.

### `const isEditable`

The backend accepts this PATCH only while status = 'draft', so a test being taken cannot change.

## questions-panel.tsx

### `QuestionsPanel`

Filtering, search and ordering are the backend's job: lists arrive final, controls only change the URL. Bank excludes
attached questions, so one search box drives both.

### `getPrompt`

Returns null when the prompt equals the title, to avoid rendering the same text twice.
