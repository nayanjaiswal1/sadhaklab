# backend/internal/features

## groups.go

### `previewableKeys`

A key belongs here only if everything reaching the feature checks it (REST `RequireFeature`, page `requireAccess`,
MCP `scopeFeature`/`mcpTool.Feature`); otherwise a group only hides links. Each must also be in `alwaysOrgEnabled`
and `alwaysEntitled`.

### `Service.SetGroupFeature`

Removing a key from its last group releases it to everyone. Removal skips the key check so retired keys can be cleared.

### `Service.AddGroupMember`

Email must be verified, so signing up with someone else's address gains nothing.

### `Service.SetGroupRollout`

Refuses a feature not already in the group: adding one to preview removes it from everyone else. Bucketing is SQL
(`feature_rollout_bucket`) so all paths agree; md5 because its output is stable across Postgres versions.

## repo.go

### `Repo.OrgAIConnectorEnabled`, `Repo.OrgSessionBookingEnabled`

No row means enabled (opt-out): both already worked for every org. Mirrors `sessions.DefaultConfig().Enabled`.

### `Repo.UserHasFeature`, `UserFeatureSQL`

For background writers with no request org; valid only for keys no pricing tier gates. `key` must be a code constant,
never user input (it is interpolated).

## service.go

### `alwaysOrgEnabled`

`ai_connector` and `session_booking` are absent on purpose: their flag lives in `org_settings` (one source of truth).

### `defaultOffKeys`

Off until a platform admin enables the org. `interview_prep` is separate from `practice_ai` (which also runs /practice
and AI question generation); the interview-prep API and page need both. `role_switch` is org-only because the
`acting_permissions` view checks only the org row ([rbac.md](../../../core/rbac.md), "Role switching").

### `userToggleable`

`ai_connector`/`session_booking` are org-gated only; members are limited by domain rules instead.

### `orgEnabled`

A key in a preview group is off for non-members whatever the override says; for members it defaults on and an org
override can still turn it off.

### `Service.Resolve`

Redis cache keyed by `feature_config_versions` counters that triggers bump on every input write, so no stale config;
Redis down only loses the cache.
