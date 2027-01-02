# frontend/app/(app)/assessments

## create-assessment-form.tsx

### `const [parentType, setParentType]`

Outside the shared config schema because parent_type is immutable after creation.

## page.tsx

### `const [assessments, org, groups]`

Authors without view_results / manage_batches still get the list, without analytics and groups.

## assessment-list.tsx

### `AssessmentList`

Filters and grouping apply only to the pages loaded so far.
