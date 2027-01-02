# frontend/components/workspace
## accept-interest-dialog.tsx
Never reveals whether the email has an account (no membership oracle); the toast is always "Invitation sent".
## add-member-dialog.tsx
### `canGrantManager`
Only the owner may grant the manager role.
## create-project-form.tsx
### `suggestKeyPrefix`
Mirrors the server fallback in backend workspace `service_project.go`.
## forbidden-section.tsx
Insufficient project role shows this, never `notFound()`: 404 is reserved for cross-project id probing and unknown share
tokens.
## member-list.tsx, track-list.tsx
### `canEditStructure`
Structure edits lock once the project leaves draft/recruiting/active (`StatusesPlanning`).
## public-interest-form.tsx
Hidden `website` field is a honeypot and the backend silently drops filled submissions. Every outcome shows the same
message (no membership or email oracle); keep it that way.
