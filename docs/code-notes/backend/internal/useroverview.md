# backend/internal/useroverview

Separate from `internal/authz` because `courses` and `journal` import `authz` (import cycle).

## handler.go

### `Handler.RegisterRoutes`
Must stay a flat `.Get()`. `r.Route("/api/admin/rbac/users/{userID}", ...)` adds a second mount that shadows
`authz`'s subtree and 404s every user-detail endpoint there.

### `Handler.HandleGetOverview`
Never add data with no `org_id` (journal, mistakes, habits, paths): an org admin must not read a member's private
content. The membership check scopes who may be read, not what is org business.

### `Handler.gather`
The feed must pass `activity.OrgVisible` (drops personal annotations and reviews, blanks reflection text). Filtering
after the limit can return fewer rows; accepted, the overview is a recap (QA #794).
