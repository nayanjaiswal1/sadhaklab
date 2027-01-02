# frontend/components/workspace/meetings
## action-item-dialog.tsx
The duplicate check is server-side on submit: a first submit with hits and `force=false` creates nothing (empty
`item.id`); "Create anyway" resubmits with force.
## attendance-dialog.tsx
No API enumerates recurring occurrences, so `occurrence_at` defaults to `starts_at` but stays editable (upsert per
occurrence).
