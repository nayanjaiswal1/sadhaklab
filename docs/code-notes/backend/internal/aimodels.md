# backend/internal/aimodels

Which AI model answers which task. Site (`/platform/ai-usage/settings`, `/api/admin/platform/ai-models`, super
admin), organization (`/org/settings/ai`, `/api/org/ai-models`, `admin.manage_security`) and person
(`/settings/ai`, `/api/user/ai-models`, `content.own_ai_key`) can each bring keys.

## tasks.go

Tasks group `CompletionRequest.Feature` by prefix in list order. An unlisted feature falls to `default`.

## store.go

- Owner order: person, current organization, site, then server env (`LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`).
  Within an owner the task's model beats its `default`.
- A personal key needs `content.own_ai_key` in the current org at call time.
- Assessment grading never uses a personal key (`siteOrOrgOnly`): a learner must not choose who marks their work.
- The person comes from `aiuser`. Roadmap and highlight-card jobs lack it and use org or site AI.
- Settings are cached 30s per replica (the saving replica reloads at once); a failed refresh keeps the old ones.
  Only the first load blocks.
- ponytail: all owners' keys load together; load per owner if there are thousands.
- A key that cannot be decrypted is skipped and logged.
- OpenRouter uses the kit `gemini` provider with a fixed address. No free-form address: it would let the server
  call internal hosts.

## router.go

- Backup answers on error, empty text, or when the main model used 60% of the caller's time (40s max). Not on
  user quota, org budget or caller cancel.
- A refused call (non-throttling 4xx, or AI off on the server) with no backup answer tries up to three other
  models of the same owner, different key first. A busy or slow model is not refused. An org's or person's refused
  key never falls back to the site's AI (spends someone else's money, sends text to an unchosen provider).
  ponytail: a refused model is retried every call so failures stay visible.
- With several failures the busy one is reported first (`joinFailures`) so jobs wait rather than burn tries.
- Only the main call counts toward the user quota; both are recorded with cost. Personal keys have no quota.
- `asConfigured` records the configured model id, not the provider's resolved alias, which would split reports.

## service.go

- A new key or model makes one real call first: a refusal is not saved; overload or unreachable saves with a
  warning.
- Keys are encrypted with `ENCRYPTION_KEY`, never returned; only the last 4 characters are shown or audited.
- A provider or model in use by a task cannot be removed. Every query filters by owner (`ownedBy`).
- An org's or person's first model becomes their `default` (a key nothing uses looks broken); the site's does not.
- Audit: site changes to the platform log, org changes to the org log, personal keys to neither.
