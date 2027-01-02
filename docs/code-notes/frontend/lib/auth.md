# frontend/lib/auth

## permission-codes.ts

### `CREATE`, `OVERSEE` (projects)

`create` makes the caller owner; `oversee` lets a tenant admin act as owner of every org workspace without membership.

### `ACCESS`

Any-of sets shared by a nav item and its page's server guard; they mirror the backend route gates.
`ACCESS.LABS` is author-only: learners reach labs through courses, paths and assignments.
