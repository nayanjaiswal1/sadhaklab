# frontend/app/(app)/org/settings/authentication

## scim-actions.ts

### `issueScimTokenAction`
Issuing replaces (revokes) any existing token. The secret appears only in this response.

## scim-card.tsx

### `secret`
Held in state, never props: it exists only in the response that created it.

## security-policy-form.tsx

### `optionalMinutes`
Blank means no limit; the bounds mirror the backend `orgpolicy` package.
