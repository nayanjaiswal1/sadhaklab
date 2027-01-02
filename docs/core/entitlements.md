# Entitlements

Decides which features an account has and how much of each it may use, from its plan, its organization and preview groups.

## Where it lives

- `backend/internal/features` (on or off), `internal/entitlements` (plans, quotas, usage), `internal/orgstorage`
  (organization storage), `internal/experiments` (A/B tests, [experiments.md](../integrations/experiments.md)).
- `frontend/lib/features.ts` (keys and labels), `/platform/features`, `/platform/pricing`, `/platform/users`, `/billing`.

## Rules

### Plans

- The default organization, or none, means the person's own plan applies. Any other organization means that
  organization's plan applies.
- A missing gate row means enabled and a missing quota row means unlimited. Adding a key without seeding every plan
  therefore opens it to all.
- Organization gates: `assessments`, `gitlab_integration`. Individual gates: `system_design`, `interview_board`,
  `load_test`, `certificates`.
- Quotas: `lab_sessions_concurrent`, `lab_hours` (per month), `login_sessions` ([auth.md](auth.md)), and for
  organizations `storage_bytes`.
- Only keys listed in `internal/entitlements` are accepted, so a typing mistake cannot create a limit that nothing reads.
- Platform staff change an account's plan, and every change writes `account_tier_changes` in the same transaction.
  Only a `super_admin` edits plan limits. A subscription also sets the plan
  ([billing.md](../money/billing.md#subscriptions)).
- `what_now` and `revision_digest` are given per user and are not part of any plan.
- `ai_connector` and `session_booking` are read from `org_settings`, so there is one source of truth for them.

### How a feature is resolved

Preview membership, then the organization's own switch, then the plan gate (skipped for preview members), then the
per-member switch, then permission grants `features.<key>`. An organization "off" always wins. A per-member "off" beats
preview and plan, but a permission grant still turns the feature on.

Results are cached in Redis under keys that contain a config version. Any write that affects features must bump the
version, or users keep the old answer for up to 30 minutes.

### Feature groups (preview)

- A feature in a group is visible only to the group's members. Everyone else gets no link, a 404 page, a 403 from the API
  and no MCP tool. Taking it out of its last group releases it to everyone.
- `rollout_pct` also lets in that share of users. The bucket is a hash of user and feature, so raising the number only
  adds people. SQL checks must use `feature_rollout_bucket`, so they agree with the Go code.
- Group changes are written to `platform_audit_logs`.

### Put a feature in preview

Wire every entry point first, then add the key to `previewableKeys` (`internal/features/groups.go`):

1. Add the key to `alwaysOrgEnabled` and `alwaysEntitled`, and to `FEATURES` and `FEATURE_META`.
2. REST: `featuresRouter.RequireFeature(key)` on its routes.
3. Pages: `requireAccess(FEATURES.X)` in `layout.tsx`, and `feature` on the nav item.
4. MCP: `scopeFeature` or `mcpTool.Feature` in `internal/mcpconnect`.
5. Background work: `features.UserFeatureSQL` or `EntitledUserIDs`.

## Org course-file storage (`storage_bytes`)

- `orgstorage.Reserve` records the file and adds its size in one conditional write, so parallel uploads cannot pass the
  limit together. Over the limit: 413 `limit_exceeded`.
- Every new upload path for an organization must call `Reserve`. Course files, lesson videos and group images do.
- `Release` runs in the same transaction as the delete, and only when no other live module or pinned release uses the
  file.
- The default organization is counted but never limited.

## Limits and open problems

- `lab_hours` is checked when a session starts and added up while it runs, so a running session can pass the limit.
- `RequireFeature` answers a plain 403 without a machine-readable code.

## Not built

Add-ons, and quotas for AI calls, mentor credits, paths and seats by plan.
