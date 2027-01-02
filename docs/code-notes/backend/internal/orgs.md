# backend/internal/orgs

## audit.go

### `func writeAuditLog`
Best-effort.

## changerequest.go

Security changes (sign-in config, AI connector, domains, activation) apply directly for platform staff and are queued
for approval otherwise; both paths must use the same `apply*` function.

### `func applyAuthConfig`
Provider availability is re-checked at apply time: it may have been withdrawn while queued.

### `func (Handler) decideChangeRequest`
Row locked first, so concurrent decisions apply once. Requesters cannot approve their own.

## domain.go

TXT record is `_mindforge-verification.<domain>`.

### `func (DomainService) Verify`
The token is never accepted from the caller: `Add` returned it, so echoing it proves nothing.

## handler.go

### `func (Handler) RegisterRoutes`
Checks run against the `{id}` org, not the JWT org. Domains, sign-in and AI connector are owner-only.

### `func (Handler) handleSwitch`
The target org's IP allowlist and MFA apply before the switch.

### `func (Handler) handleListMembers`
view_members-only callers get no email, status or join date.

### `func (Handler) handlePutContentApproval`
Gates only new activations, pins and track-latest picks; content already served stays.

## invite.go

### `const emailSendHandler`
Duplicated job constants (import cycle with `internal/jobs/handlers`).

### `func (InviteService) Resend`
Token rotation and the email job commit together, or the old link dies with no new one sent.

### `func (InviteService) SendEmail`
`Create` does not send: the bulk job uses its own paced sender.

### `func (InviteService) Join`
The claim (`accepted_at` NULL to set) decides races. The invite is bound to the invited, verified email. The inviter's
authority is re-checked at redemption. An already-active member is never demoted.

## invite_project.go

Workspace accepts become learner invites written on the workspace's tx; the token is issued by the email job so no
plaintext credential sits in a job payload.

### `func (InviteService) CreateForProject`
Skips CanGrantRole (the workspace manager gate authorizes). Reuses the pending invite (`uq_org_invite_pending`).

### `func joinLinkedProjects`
Lock order as in the workspace package: project row, then member/interest rows.

## member.go

### `func normalizeTitle`
Title is a label only (no role or session_version change); length in runes to match the DB `char_length` check.

### `func outranks`
Non-owners manage only strictly lower ranks (and themselves).

### `func (MemberService) Update`, `func (MemberService) Remove`
Role/status changes bump session_version and flush cached permissions. Remove also revokes every RBAC role and direct
grant in the org, so a re-add inherits nothing.

### `func removeFromOrgWorkspaces`
Raw SQL, not a workspace import (cycle). Rows where the user is project owner are left (no succession policy): an
admin transfers ownership by hand; the removed owner is effectively read-only. Unassigns are logged as
`source='system'` events; managers are not notified.

## policy.go

Security policies apply directly (audit-logged, no platform approval): they only tighten access, and a lock-out guard
(`ConfirmLockout`) protects the admin saving an allowlist that excludes their own IP.

## repo.go

### `func (Repo) GetOIDCSecret`
Prefers `oidc_client_secret_enc`, falls back to the deprecated plaintext column.

### `func (Repo) BackfillOIDCSecrets`
Encrypts plaintext secrets, idempotently. No caller in the code; the plaintext column is left as is.

## service.go

### `func (OrgService) Bootstrap`
Idempotent (ON CONFLICT DO NOTHING); runs outside the create tx.

### `var ssoProviderUnavailable`
SAML is allowed by the DB but has no login flow, so it cannot be selected.

## types.go

### `var invitableRoles`
Must match the `org_invites` check constraint, or a bulk invite is accepted and then every row fails inside the job.
