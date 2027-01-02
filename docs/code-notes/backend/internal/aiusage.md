# backend/internal/aiusage

## billing.go

Payer (`site`, `org`, `user`) and price travel in the context because `llm.UsageSink` gets only the event. Calls
on an org's or person's own key skip the daily cap and org budget and stay out of platform reports and the
failing-AI alert. `NoteFailure` attaches the provider's reason (kit events have no field for it).

## recorder.go

### `CheckBudget`

Concurrent calls started before the last is recorded can overshoot by their own cost.

### `checkDailyCap`

Global runaway guard (`LLM_GLOBAL_DAILY_BUDGET_USD`, 0 = off), UTC day.
ponytail: the kit calls CheckBudget only when the call carries an org, so org-less calls are counted but never
stopped; covering them needs a kit change.

### `Record`

Raw row, daily rollup and month spend in one transaction; metering failures never fail the AI call.

## report.go

### `topOrgs`

ponytail: by-org report shows only the biggest `topOrgs` spenders; add a cursor if that bites.

### `ByOrg`

Org-less calls are summed into `Unattributed` so the page never says no AI was used while the overview shows calls.

## routes.go

### `RegisterPlatformRoutes`

Platform staff read; only the platform owner changes budgets, since a budget can switch an org's AI off.
