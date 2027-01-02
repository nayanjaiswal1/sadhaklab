# backend/internal/platformstaff

## staff.go

### `package platformstaff`
Platform admins review orgs and approve change requests but hold no tenant content access.

### `Router.lookup`
Exact email match only: it must not become a way to browse accounts.

### `Router.SetRole`
Bumps `session_version`: a demoted admin loses access at once, a promoted one re-signs in and meets mandatory MFA.
