# backend/internal/middleware

## auth.go

### `const AccountHeader`
Browser clients send the account the page was rendered for; a mismatch (switched in another tab) is a 409.

### `func RequireAuth`
A live view_as cookie owned by the caller swaps in the viewed account's claims and refuses every non-safe method
except ending the view. Viewing does not touch the viewed user's `last_active_at`.

## idempotency.go

### `func Idempotency`
Claim is taken before the handler runs (concurrent duplicate: 409). Only a 2xx is stored and replayed; other outcomes
release the claim; same key with a different body is 422. Storage errors never fail the request. GET/DELETE and
unauthenticated requests pass through.

## llmquota.go

### `func LLMQuotaContext`
Must run after RequireAuth. Rewrites any error status to 429 when the AI quota rejected a call.

### `func (quotaWriter) Flush`
SSE handlers assert `http.Flusher`, which `Unwrap` alone does not satisfy.

## logredact.go

### `func RedactRequestURI`
Must run before chimiddleware.Logger. Add new credential path segments or query params to `secretPathSegments` /
`secretQueryParams`.

## maintenance.go

### `var maintenanceExempt`
Sign-in/out, view-as end, error reports and machine callers stay writable; other `/api/auth` account changes pause.
ponytail: MCP tool calls that write are not blocked; ceiling is per-tool write gating inside internal/mcpconnect.

### `func Maintenance`
Fails open if the switch cannot be read: a settings outage must not take the API down.

## org.go

### `func RequireOrgMember`
Org is URL `{id}`, then `X-Org-Id`, then JWT. The resolved org becomes the database scope
([tenant-row-security.md](../../../core/tenant-row-security.md)).

### `func RequireActiveOrg`
Onboarding and pending-verification orgs pass so they can finish setup.

## orgsecurity.go

### `func RequireOrgSecurity`
Policy follows the org the token is scoped to. Session limits apply even on exempt paths. Platform staff viewing an
account are not bound by that org's policy.

## ratelimit.go

### `func RateLimit`
Keyed by IP and path. Not enough against credential stuffing: browser auth calls arrive through the Next.js server
from shared addresses, so auth also limits by account (`auth.Handler.limitByAccount`).

### `func RateLimitPaths`
Paths sharing a `Bucket` share one budget, so varying a token in the path does not evade it.

## role.go

### `func LookupOrgRole`
Use it where "not a member" allows something: it returns a database error instead of hiding it.

### `func LiveOrgRole`
False on a database error too, so use it only where false means "deny".
Never trust the JWT `org_role` claim (it outlives a demotion). Authorization is permission-code based
(`authz.RequirePermission`); the label is only for membership, ownership and `OrgRoleRank` grant ceilings.

### `const PlatformRoleSuperAdmin, PlatformRoleAdmin`
platform_admin reviews orgs but holds no membership and never gets tenant content.

### `func RequirePlatformRole`
Allowed requests see every org's rows.

## trustedip.go

### `func TrustedClientIPHeader`
Runs before kit's RealIP and honours the header only from a trusted proxy with a single IP literal.
ponytail: generic (rule 13) and belongs in the shared kit's RealIP; move it there with the next kit release.
