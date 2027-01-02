# frontend/app/platform/ai-usage

## (tabs)/page.tsx

### dead jobs list
Dead `llm.task` jobs (owner only: `/api/admin/jobs` is super-admin) show why background AI calls fail.
Known limit: synchronous call failures are counted without a reason (`llm.UsageEvent` has no error field).

## (tabs)/orgs/page.tsx

### table
The "No organization" row keeps per-org totals equal to the overview.

## (tabs)/settings/page.tsx

### `scope`
`ai-settings-panel.tsx` is shared with `/org/settings/ai` and `/settings/ai`. `showSaveResult` separates "saved
but test call failed" from a refused save.
