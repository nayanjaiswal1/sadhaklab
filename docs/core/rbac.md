# RBAC

Access is decided by permission codes held in one organization. Role names and member labels never decide access.

## Where it lives

| Part | Place |
|---|---|
| Engine, guards, admin API | `backend/internal/authz` (`routes.go` lists every admin route and its guard) |
| Member label to system role | `backend/internal/authz/sysrole` (`Sync`, `SeatAvailable`) |
| Platform staff guards, label ranks | `backend/internal/middleware/role.go` |
| Permissions, system roles, grants | `001_baseline.sql`, then `027`, `034`, `035`, `040` in `backend/db/migrations` |
| Role matrix (source of truth) | `backend/internal/authz/testdata/role_matrix.golden.json` |
| Frontend codes and shared sets | `frontend/lib/auth/permission-codes.ts` (`PERMISSIONS`, `ACCESS`) |
| Frontend checks | `lib/server/permissions.ts`, `lib/auth/permissions.tsx`, `components/auth/can.tsx`, `lib/nav.ts` |

## 1. Design Principles

- Check a permission code, never a role name, `claims.OrgRole` or `org_members.role`. The label is used only for display,
  owner-only actions and rank (`OrgRoleRank`: who may change whom).
- A permission code never changes once shipped: code, tests and audit rows refer to it.
- System roles are read-only for organizations. Custom roles belong to one organization, and the trigger
  `trg_user_role_org_scope` rejects assigning one in another organization.
- Another organization's role returns the same 404 as a missing one, so its existence does not leak.
- Redis is only a cache. A Redis failure falls through to the database and never blocks the request.
- No inheritance between roles: each role lists its codes.
- `user_permission_overrides` grants one code straight to a user, for one-off cases. Use a role for anything recurring.

## 2. Data

Only what the schema does not show.

### `user_roles`

`user_roles` plus `user_permission_overrides` is the only input to access; `org_members.role` is a label.

- Every insert or change of that label calls `sysrole.Sync` in the same transaction. Without it the member has no
  permissions at all. Mapping: `owner` -> `tenant_admin` + `org_owner`, `admin` -> `tenant_admin`,
  `instructor` -> `instructor`, `mentor` -> `mentor`, `learner` -> `member`.
- `Sync` revokes only the roles mapped from the old label; extra roles given in the RBAC admin stay.
- Flush the permission cache after the commit (`Service.InvalidateUser`).
- A role that is still assigned cannot be hard-deleted (`ON DELETE RESTRICT`); disabling it is the soft delete.

### `effective_permissions` and `acting_permissions` (views)

- `effective_permissions`: what a person holds: active roles plus overrides, active permissions and active membership only.
  Read it for recipient lists (`OrgPermissionHolders`) and the mandatory two-factor check (`auth/mfa.go`).
- `acting_permissions`: the same, narrowed to the role the person acts as. Every request-time check reads it.
- Never join `user_roles` to `role_permissions` by hand: such copies skip overrides, `is_active` and suspended members.

### Role switching

Feature `role_switch`: off by default, organization level only. A member with several roles acts as one of them
(`org_members.active_role_id`), which also suspends their overrides. It can only remove codes. If the flag is off or the role
is no longer held, the view returns every held role again. Two-factor and alerts use `effective_permissions`, so an admin
acting as a learner still needs two-factor and still gets alerts. API: `GET /api/me/roles`, `PUT /api/me/active-role`.

ponytail: turning the flag off does not flush caches, so a user acting as one role keeps the narrowed set for up to the
5-minute cache TTL. Flush per organization if that matters.

## 3. Permissions and system roles

Names and descriptions of codes are in the migrations. `TestSystemRoleMatrix_Golden` compares a migrated database with the
golden file; after an intended change run
`UPDATE_GOLDEN=1 go test -run TestSystemRoleMatrix_Golden ./internal/authz` in `backend/` and update this section.

### System Roles

Fixed ids `11111111-1111-1111-1111-00000000000N`; never change them. `org_owner` has a generated id.

| N | Role | Holds |
|---|---|---|
| 1 | `viewer` | `courses.view` |
| 2 | `member` | Learner codes, `courses.view`, `courses.enroll`, `assessments.take`, `assessments.view_assigned`, `mentoring.chat`, `content.system_design` |
| 3 | `instructor` | `member` plus authoring and analytics of courses, authoring of assessments, labs, contests and projects, `groups.manage`, `wiki.*`, `content.wiki`, `integrity.review`, `labs.attach`, `messaging.moderate`, `admin.view_members`, ticket assignment, mentor verification and session booking |
| 4 | `mentor` | `member` plus `assessments.view_results`, `mentoring.manage_batches`, `mentoring.view_students`, `mentoring.view_tickets`, `mentoring.claim_tickets`, `labs.attach`, `messaging.moderate`, `wiki.manage_spaces`, `content.wiki`, `projects.create`, `projects.view`, `admin.view_members` |
| 5 | `tenant_admin` | Every code except the learner codes, `mentoring.claim_tickets`, `admin.manage_security` and `features.*` |
| 6 | `support_agent` | `support.manage` |
| - | `org_owner` | `admin.manage_security`, on top of `tenant_admin` |

Learner codes: `practice.use`, `content.srs`, `content.paths`, `content.entries`, `content.tasks`, `content.captures`,
`content.interview_exp`, `content.certificates`. An admin who also learns needs the `member` role as well.

Codes whose meaning is not obvious:

| Code | Note |
|---|---|
| `groups.manage` | Lifts mentor scoping across the organization. Without it, results and review queues show a mentor only their groups and the groups below them |
| `assessments.manage_batches` | Group courses and offline test scores; the code keeps its old name |
| `mentoring.manage_batches` | Navigation and dashboard marker only; the backend never checks it |
| `courses.delete` | Archive and restore courses, see archived ones; not the permanent delete |
| `courses.delete_permanently` | Permanent delete; `tenant_admin` only, an admin can add it to a custom role |
| `courses.enroll` | No route enforces it; an admin keeps it to preview a course |
| `mentoring.claim_tickets` | Mentor only; holders get the escalation email |
| `labs.attach` | Also needs the teaching relationship and the learner's consent ([labs.md](../labs/labs.md)) |
| `features.*` | Granted to no role; the feature-flag system gates those tools |
| `content.wiki`, `projects.view` | `/api/me/permissions` also adds both for an active or invited member of any project in the organization |

Group heads: a lead mentor (`group_members.is_lead`) manages details and ordinary mentors in their own subtree. Appointing,
demoting or removing a lead needs `groups.manage` (`ErrLeadProtected`), so a head cannot raise anyone to their own level.

## 4. Guards

| Guard | Use |
|---|---|
| `RequirePermission` | All codes, in the token's organization |
| `RequireAnyPermission` | One of the codes, in the token's organization |
| `RequireOrgCtxPermission` | Routes under `/api/orgs/{id}` that act only on that organization; runs after `RequireOrgMember` |
| `Service.HasPermission` | Inside a handler, when the code changes the answer instead of gating the route |

If `RequireOrgMember` resolved a different organization than the token's, the first two require the codes in both. Such handlers
may read one organization and write the other, so an admin of one must not act on another.

Cache: `rbac:perms:{org}:{user}`, 5 minutes. Role changes flush every holder. The `rbac:invalidate` channel has no subscriber.

### Who may grant what (`admin_service.go`)

- Nobody can grant a code they do not hold (`ErrNotHeld`).
- Codes with `permissions.owner_only` (`admin.manage_members`, `_roles`, `_permissions`, `_org`, `_security`) can be granted
  only by an owner, so an admin cannot make a peer admin.
- Changing a member needs a higher label rank than theirs; owners may change anyone.
- `org_owner` follows the owner label and cannot be assigned or revoked through the API.
- The last owner cannot lose `tenant_admin`.
- An override needs both `admin.manage_members` and `admin.manage_permissions`.

### Platform tiers

`users.platform_role` is separate from organization roles and gives no access to organization content by itself.

| Tier | Guard | Scope |
|---|---|---|
| `super_admin` | `RequirePlatformRole(pool, PlatformRoleSuperAdmin)` | Everything, including staff, jobs and plans |
| `platform_admin` | `RequirePlatformStaff(pool)` (also admits `super_admin`) | Staff routes only |

Both guards widen the database scope to all organizations ([tenant-row-security.md](tenant-row-security.md)). Two-factor is
mandatory for both tiers and for holders of `admin.manage_org` or `admin.manage_roles`.

## 5. Audit Log

- One read endpoint: `GET /api/admin/rbac/audit`, limited to the token's organization. `/org/settings/audit-log` and the user page
  use it. Account security events are separate: `GET /api/admin/rbac/users/{userID}/security-events`.
- `subject_id=<user>` returns entries done to or by that user.
- MCP calls that changed nothing are hidden unless `action` is given.
- Reading the log is not logged. Rows are kept for `RETENTION_AUDIT_DAYS` (730 by default).
- RBAC audit writes are retried once, then only logged: a failed audit does not undo the change.

## 6. Frontend

- The frontend only hides things. The backend guard is the access control, so add it first.
- Server page: `await requireAnyPermission([...])` before any fetch; it redirects to the "unavailable" page. Pair a client page with
  a server `layout.tsx` that checks, as `admin/rbac/roles/[id]` does, because a client check still renders the page.
- Never pass `fallback={notFound()}` to `<Can>`: it throws whatever the permission is.
- Share any-of sets through `ACCESS`, so the navigation item and the page guard cannot disagree.
- A navigation item needs `requiredPermission`, `hub` or a `publicReason` (`lib/nav.test.ts`).
- `proxy.ts` treats every path as private unless it is on its public lists. It checks only for a session, not for permissions.
- Dashboard views come from codes (`lib/dashboard/views.ts`); the saved choice is only a preference.

## 7. Steps: add a permission

1. New migration (and its `.down.sql`): insert the code with `ON CONFLICT (code) DO NOTHING`, grant it to every system role that
   should have it. Copy `040_booking_policy_permission.sql`. Do not edit `001_baseline.sql`: live databases never run it again.
2. Guard the route. Add a row to `backend/internal/api/rbac_routes_db_test.go` saying which system roles may call it.
3. Add the constant to `permission-codes.ts`, then the page guard and the navigation item.
4. Regenerate the golden file and update section 3.

An MCP tool declares the same code as its REST route ([ai-connector.md](../integrations/ai-connector.md#permission-gate-rbac)).
