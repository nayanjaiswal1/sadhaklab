# Organizations

An organization is a tenant (college, bootcamp, company) with its own members, courses and settings. A user can belong to
several, with a different role in each.

## Where it lives

`backend/internal/orgs`, `internal/orgpolicy`, `internal/platformstaff`, `internal/authz/sysrole`,
`internal/middleware/{org,orgsecurity}.go`; frontend `frontend/app/(app)/org`. Permissions are in [rbac.md](rbac.md),
sign-in policy in [sso.md](sso.md), row security in [tenant-row-security.md](tenant-row-security.md).

## Rules

### Access

- Membership roles, highest first: `owner`, `admin`, `mentor`, `instructor`, `learner`. The role is a label and a rank.
  Permissions come only from `user_roles`.
- Every insert or role change in `org_members` calls `sysrole.Sync` in the same transaction; otherwise the label and the
  permissions disagree.
- `/api/orgs/{id}` routes use `RequireOrgMember`, then `RequireOrgCtxPermission`, which checks the permission in the
  `{id}` organization and not in the one the token is switched to.
- Nobody can grant or manage a role at or above their own, except an owner.
- `GET /members` returns full rows only with `admin.manage_members`; with `admin.view_members` there is no email or
  status.
- Any signed-in user can create an organization. It starts as `pending_verification` and activation needs platform
  approval.

### Members

- Status is `active`, `suspended` or `removed`. Removing is a soft delete: it removes the person's roles and overrides in
  the organization and revokes their sessions. Projects they own stay theirs.
- Access to GitLab repositories follows the status, also through SCIM, a platform account suspension and account deletion:
  see [project-workspace.md](../collab/project-workspace.md#leaving).
- A role or status change bumps `session_version` and clears the permission cache. Suspending also revokes MCP
  connections in that organization.
- A member title (at most 100 characters) is display text and never affects permissions.
- Switching organization runs the target's security policy first and then issues a new access token.

### Invites

- A link lives 7 days, and only the token's hash is stored.
- To accept, the user must be signed in with a verified email equal to the invited one. The inviter must still be active
  and still allowed to give that role.
- A suspended member cannot come back through an invite. An active member keeps the current role.

### Allowed email domains

`org_auth_config.allowed_domains` limits who can join by invite; empty allows everyone. The match is exact: `school.edu`
does not cover `mail.school.edu`. It is checked when an invite is created and again when it is accepted. Members who are
already in are not affected. SSO and SCIM do not use this list: SSO needs the verified domain and SCIM follows the company
directory.

### Change requests (owner security changes need platform approval)

- Six changes go through the gate in `orgs/changerequest.go`: `auth_config`, `ai_connector_config`, `domain_add`,
  `domain_auto_join`, `domain_remove`, `org_activate`.
- Platform staff apply them at once. Anyone else with `admin.manage_security` gets 202 and a pending row.
- Both paths must run the same `apply...` function, so an approved change is the same as a direct one.
- One pending request per organization, kind and target; a second one is 409, also when its content differs.
- Approval is one transaction with the row locked. The requester cannot approve their own request (403). If applying
  fails, the request stays pending. Decisions are written to the audit logs.
- SSO, sign-in policy and content-approval changes do not pass through this gate.

### Platform staff

Only a `super_admin` can make someone `platform_admin` or `user`. Nobody can change themselves, the last active
`super_admin` cannot be demoted, and a promoted user must be active with a verified email. Every change bumps
`session_version` and is audited.

### Reports and assignments

- Reports (`admin.view_reports`) cover active learners only; CSV exports are limited to 20 an hour per user.
- "Hardest questions" shows only questions with at least 5 learners, so one person cannot be picked out.
- An assignment to a group covers its whole subtree, and people who join later inherit it. Job `assignments.reminder`
  sends one due-soon and one overdue message per learner, and none once the deadline is 14 days past.

## Data

`org_settings` has one JSONB column per namespace: `ai_connector`, `jobs`, `gitlab`, `labs`, `session_booking`, `ppp`
(`auth` is unused). Read them through the `orgs.Repo` getters and never with raw SQL: an empty column must become the
default struct, and for `ai_connector` and `session_booking` empty means enabled.

## Limits and open problems

- Removing or demoting the last owner is blocked by a database trigger, but the API answers 500 instead of 409: the code
  looks for an error code that the trigger does not raise.
- The seat limit is enforced only for SSO and SCIM, not when someone accepts an invite.
- `auto_join_enabled` on a domain has no effect.
