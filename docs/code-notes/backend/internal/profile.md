# backend/internal/profile

## handler.go

### `permViewMemberProfile`
`admin.manage_members` is resolved live from effective_permissions, never from the JWT, so a demoted admin loses
access at once. `platform_role` grants nothing here.

## models.go

### `ValidDefaultLandingPages`
Keep in step with `user_profiles_default_landing_page_check` and `DEFAULT_LANDING_PAGE_OPTIONS` in
`frontend/lib/constants.ts`. Only routes with no feature or permission gate.

## repo.go

### `Repo.GetLockedFields`
Union across all of the user's groups: the most restrictive wins.

### `Repo.GetStats`
Counts come from source tables so they cannot drift; only enrollment, completion and streak use `user_stats`.

### `nilOrSlice`
A nil `*[]string` would be encoded by pgx as an empty array, not NULL. `nilOrBytes` likewise keeps existing JSONB.

## resume.go

### `Service.ParseResume`
The model sees only extracted text, never the PDF; nothing is saved until the client applies it.

## service.go

### `validLastPage`
Same-origin absolute path only (open-redirect guard); mirrors `user_profiles_last_page_check`.

### `Service.UploadAvatar`
WebP cannot be decoded by the stdlib, so it is stored as-is without resizing.

### `Service.GetPublicProfile`
`public_enabled` false is 404 (hides existence). Certificates always show: each is already publicly verifiable.

### `Service.GetUserProfile`
A target outside the caller's org answers like a missing user, so admins cannot probe other tenants.
