# e2e suite (`e2e/`)

Black-box Playwright tests: setup, tags, expected failures and limits are in [e2e/README.md](../../e2e/README.md).

## playwright.config.ts

### `grepInvert: env.allowWrites ? undefined : /@writes/`

Tests tagged @writes change data: they run only with E2E_ALLOW_WRITES=1 or `npm run test:writes` (env.ts reads
`npm_lifecycle_event`, so no cross-env is needed).

## src/data.ts

### `COUNTED_PATHS`

Path names promise a problem count that content does not have (NeetCode 150 has fewer; the LeetCode roadmap adds review
days), so the test compares rows with the page's "/ N solved" counter, not the number in the name (issue #606).

### `PUBLIC_LESSON`

SQL Mastery is not public, so signed-out tests use a public course.

## src/env.ts

### `authFile`

Saved sessions are per host, so a localhost session is never replayed against sadhaklab.in or the reverse.

## src/expected-failures.ts

### `test`

A test linked to an issue in `OPEN_ISSUES` (src/issues.ts) is expected to fail; when it passes unexpectedly, delete the
number there.

## src/pages/lesson-page.ts

### `answerCheck`

Black-box by design: tries options until the page says correct; the suite never reads answers from the app.

## tests/mcp/mindforge.spec.ts

### `test.describe('C1. Start a session with get_learning_context', ...)`

The MCP token belongs to a real account, so nothing here writes.

## tests/staff/console.spec.ts

### `test.describe('S1 console overview', ...)`

Read-only by design: staff actions (flags, pricing, maintenance mode, retries) affect every user.

## .github/workflows/e2e.yml

The `stack` job runs on a hosted runner because the 1 GB self-hosted box cannot hold the stack. Its DB user is a
non-superuser because a superuser skips row security. The nightly `visitor` job runs against sadhaklab.in and writes
nothing; signed-in roles there stay manual (they need real accounts).
