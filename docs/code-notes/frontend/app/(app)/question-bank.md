# frontend/app/(app)/question-bank

## create-question-form.tsx

### `NO_CATEGORY`
Sentinel: Radix Select items cannot have an empty string value.

## question-list.tsx

### `QuestionList`
The type filter is server-side (`shallow: false`) so counts and every page match. Default grouping is by course:
generated course-quiz questions have no category and would all be "Uncategorized".

### `questionTitle`
Course-quiz titles are a truncated Markdown prompt (generator `questionTitle`), hence `plainSummary`.
Do not trim course tags at the generator: `skillgap` matches on them.
