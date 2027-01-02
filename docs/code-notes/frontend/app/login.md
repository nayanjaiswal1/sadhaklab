# frontend/app/login

## actions.ts

### `mfaStep`
MFA accounts and privileged roles get a challenge, not a session: no cookies are minted yet.

## page.tsx

### `adding`
A cookie is not a session: redirect only when the backend resolves the user, or `/dashboard` bounces back.
`?add=1` lets a signed-in user sign in as another account.
