# frontend/app/register

## actions.ts

### `getFields`
The backend's top-level error is a generic "validation failed"; the real reason is in `fields`.

## page.tsx

### `dynamic`
`force-dynamic`: depends on the live sign-up mode, which the image build cannot read.

### closed sign-ups
Invited and allowlisted people still register here; the backend decides.

## request-access-actions.ts

### `requestAccessAction`
Same answer for every email (no account enumeration).
