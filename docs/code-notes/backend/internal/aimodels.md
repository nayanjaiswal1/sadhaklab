# backend/internal/aimodels

Which AI model answers which task. Three owners can bring keys, each with the same page and routes:

| Owner | Page | Routes | Who |
|---|---|---|---|
| Site | `/platform/ai-usage/settings` | `/api/admin/platform/ai-models` | super admins |
| Organization | `/org/settings/ai` | `/api/org/ai-models` | `admin.manage_security` |
| Person | `/settings/ai` | `/api/user/ai-models` | `content.own_ai_key` (tenant admins by default; give it to other roles on the roles page) |

Update the entry when you change the code it describes.

## tasks.go

A task is a group of `CompletionRequest.Feature` values, matched by prefix in list order. A feature that no
group lists belongs to `default` ("Everything else"), so a new AI feature works before anyone adds it here.

## store.go

Each request picks its owner in this order: the person, their current organization, the site, then the server
setting (`LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`). Within an owner the task's own model comes before the
`default` task's model; an owner with neither is passed over. With empty tables the site behaves as it did before.

- A personal key needs `content.own_ai_key` in the current organization at the time of the call, so taking the
  permission away stops the key at once (after the permission cache expires).
- Assessment grading never uses a personal key (`siteOrOrgOnly`): a learner must not choose who marks their work.
- The person comes from `aiuser`, set where a request, an MCP call or a background job knows whose work it is.
  Roadmap and highlight-card jobs do not know it and use the organization's or the site's AI.

- Settings are cached for 30 seconds per replica, so another replica sees a change within that time; the replica
  that saved it reloads at once. While one request refreshes, the others keep the previous settings. If a refresh
  fails, the previous settings stay in use and the next call tries again.
- The first load waits for the database; only the zero snapshot blocks.
- ponytail: every owner's keys are loaded together. Load per owner if there are ever thousands of keys.
- A key that cannot be decrypted is skipped and logged, so one bad row cannot stop everyone's AI.
- OpenRouter speaks the OpenAI format, so it uses the kit's `gemini` provider with OpenRouter's fixed address.
  There is no free-form address: it would let the server call internal hosts.

## router.go

- The backup answers after an error, an answer without text, or a main model that used 60% of the caller's time
  (40 seconds at most, also when the caller set no deadline). It does not answer when the user is over the quota,
  the org is over its budget, or the caller gave up.
- A refused call (a 4xx that is not throttling: wrong key, unknown model, no credit; or AI switched off on the server)
  will keep failing, so when no backup answers, up to three other models of the same owner are tried: the owner's
  `default` models, then its other saved models, then, for the site, the server setting. Models on a different key come
  first. A busy or slow model is not refused: nothing else is tried unless the admin chose a backup. An organization's
  or person's refused key never moves to the site's AI, which would spend someone else's money and send their text to a
  provider they did not choose. ponytail: a refused model is called again each time, so its failures stay visible; skip
  it for a while if the extra call ever costs too much time.
- When several calls fail, the busy one is reported first (`joinFailures`), so a job waits instead of using up its tries.
- The reason for a failure goes to the usage sink through `aiusage.NoteFailure`, with the key removed.
- A failed token count is reported as unsupported, so callers estimate instead of stopping before the model fallback.
- Only the main call counts towards the user's quota; both calls are recorded with their own cost. A personal key
  has no quota: its owner pays.
- Each call carries `aiusage.Billing`: who pays and the saved price.
- `asConfigured` records the model id saved on the page. Providers answer with a resolved id (an alias, a dated
  suffix), which would split the reports.

## service.go

- Adding a key or a model makes one small real call first. A refusal (wrong key, unknown model, no text in the
  answer) is not saved. A provider that is overloaded, unreachable or slow is saved with a warning, because the key may
  be fine.
- Keys are encrypted with `ENCRYPTION_KEY` and never returned; the page and the audit log get the last 4 characters.
- A provider or model that a task uses cannot be removed.
- `SetTasks` replaces all of the owner's assignments in one transaction.
- Every query filters by owner (`ownedBy`), so another owner's id is "not found".
- An organization's or person's first model becomes their `default`, because a key that nothing uses looks broken.
  The site's does not: the server setting already answers.
- Site changes go to the platform audit log, organization changes to the organization's; personal keys to neither.

## service_db_test.go

Assign, price, count costs per task, refuse removal while in use, fall back to the server model afterwards, and
one audit row per change.
