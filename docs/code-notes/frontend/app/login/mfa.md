# frontend/app/login/mfa

## actions.ts

### `INVALID_CODE_MESSAGE`
Contract with `backend/internal/auth/mfa.go`: any other 401 means the challenge expired or was spent.

### success return
Keep the challenge cookie: deleting it re-renders `/login/mfa`, redirects to `/login` and unmounts the
recovery-codes screen. It is single-use server-side and expires by itself.
