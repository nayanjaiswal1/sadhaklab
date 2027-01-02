# frontend/components/labs/builder

## publish-step.tsx

### `PublishStep`
One backend transaction, only for the verified build of the current composition.

## ticket-draft-panel.tsx

### `TicketDraftPanel`
Drafted only for a buildable composition; the server caches per (composition, persona).

## update-list.tsx

### `UpdateList`
Taking a block update is a new recipe revision: rebuild, re-verify, republish.

## text-block-form.tsx

### `existing`
Editing appends a new immutable block version.

## yank-version-button.tsx

### `YankVersionButton`
Platform super_admin only: blocks new builds from a version; published labs keep running.
`YankSchema` mirrors `labauthor` `maxYankReason`.
