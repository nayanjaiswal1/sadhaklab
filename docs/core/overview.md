# Overview

MindForge is a learning platform for many organizations (colleges, bootcamps, companies) and for individuals. People
learn through courses, labs, coding challenges, quizzes and mentors.

## Where it lives

Go and Chi API in `backend`, Next.js app in `frontend`, PostgreSQL, Redis, S3-compatible storage; deployed with
Kubernetes (Helm) or Docker Compose. Exact versions: `backend/go.mod`, `frontend/package.json`. Packages and routes:
[index/README.md](../index/README.md).

## Rules

### Roles

Check permission codes, never role names ([rbac.md](rbac.md)).

| Level | Values | Meaning |
|---|---|---|
| Platform (`users.platform_role`) | `super_admin`, `platform_admin`, `user` | Runs the whole platform |
| System roles (`user_roles`) | `viewer`, `member`, `instructor`, `mentor`, `tenant_admin`, `support_agent` | Several per organization; permissions are their union plus per-user overrides |
| Membership (`org_members.role`) | `owner`, `admin`, `mentor`, `instructor`, `learner` | Label and rank; `sysrole.Sync` assigns the matching system role |

People without an account can see free previews and take public tests from a link.

### Tenancy

- Every signed-in user acts in one active organization. A person without their own belongs to `DEFAULT_ORG_ID`.
- Filter every query on organization data by `org_id` from the token, never from the request. Row security in the
  database is a second check, not a replacement ([tenant-row-security.md](tenant-row-security.md)).
- Personal tables (journal, mistakes, habits, paths) have no `org_id`. Never show them to an organization admin: the user
  may have written them before joining. The admin user overview therefore shows only organization data.
- `org` and `feature` leaderboards always use the caller's organization. `batch`, `group` and `course` boards answer 403
  if the id belongs to another one. The `global` board shows "Learner" in place of a name unless that person turned on
  `ui_prefs.leaderboard_name`, so it cannot be used as a directory of other organizations.

### API responses

- Success: `{ "data": ... }`. Error: `{ "error": "text for people", "code": "snake_case" }`; `code` is optional.
- Clients branch on `code` and never on the text, so the text can change. The package that sends a code owns it
  (`httputil.WriteErrorCode`, or `ErrSpec.Code` in `WriteDomainError`). Lab codes are in
  `backend/internal/labs/codes.go` and mirrored in `LAB_ERROR_CODES` (`frontend/lib/labs.ts`): change both together.
- Never send `err.Error()` to a client.

### Public tests (`/api/p/{code}`)

- Attempts per email are capped by `max_attempts` under an advisory lock, so parallel starts cannot pass the cap.
- The candidate token travels in the `X-Attempt-Token` header and not in the URL, where it would reach logs. It works
  until the time limit plus 24 hours.
- The server enforces the time limit, with 2 minutes of grace.
- Scores are returned only when the test has `show_results` on.

### Privacy

AI use of a person's own content is opt-in; export, erasure and nominee are in [auth.md](auth.md), and how long data is
kept is in [infrastructure.md](infrastructure.md#data-retention).

## Not built

White-label and custom domains, video DRM, a Zapier app ([webhooks](../integrations/webhooks.md) exist), a forum across
courses, and the live interview board ([interview.md](../planned/interview.md)).
