# End-to-end tests

Black-box Playwright tests for [sadhaklab.in](https://sadhaklab.in). They drive the site as a person does and never read the
app source. Flows they cover: [docs/qa/FLOWS.md](../docs/qa/FLOWS.md); test titles start with the flow id (`L11`, `O7`), so
grep `tests/` for it. Why odd lines exist: [docs/code-notes/e2e.md](../docs/code-notes/e2e.md).

## Run

```sh
npm ci && npx playwright install chromium
cp .env.example .env                  # accounts you have; never commit it
npm run check                         # type check, lint, list the tests
npm run auth                          # sign every role in once, in a visible browser
npm test                              # everything that does not write
npm run test:smoke
npm run test:writes                   # include @writes; test accounts only
npx playwright test --project=learner # one role
npx playwright test --grep @issue-572 # tests of one lms issue
npm run report
```

| Variable | Used for |
| --- | --- |
| `BASE_URL` | Site under test, default `https://sadhaklab.in`. Prefer staging |
| `E2E_<ROLE>_EMAIL`, `_PASSWORD` | `LEARNER`, `STAFF`, `OWNER`, `ADMIN`, `INSTRUCTOR`, `MENTOR`. A role without them is skipped, not failed. `E2E_STAFF_TOTP_SECRET` passes 2FA |
| `E2E_ALLOW_WRITES=1` | Also runs `@writes` tests |
| `E2E_SCRATCH_COURSE` | Course the enrol test may unenrol from, default `docker` |
| `MCP_URL`, `MCP_TOKEN` | MindForge MCP, read-only tests |
| `BM_MCP_URL`, `BM_MCP_TOKEN` | Basic Memory MCP |

- **Production:** without writes the suite only reads. Never run `@writes` against a real learner: use staging or a QA account.
  Anything created is marked `QA-TEST`. Destructive staff and org actions stop before submit; MindForge MCP `apply` and `delete`
  are never called.
- **Sessions** are saved to `.auth/<host>/<role>.json` (git-ignored) and reused for 12 hours. With the real Turnstile key, run
  `npm run auth` and pass the check by hand (90 seconds).

## Rules for tests

- One project per role (`playwright.config.ts`). Fixtures (`src/fixtures.ts`) hand tests small page objects (`src/pages/`) that own
  locators and multi-step actions; tests hold the assertions.
- Locate by role and label. Web-first assertions only: no fixed waits, no `isVisible()`.
- Write tests that touch the same lesson or setting share a `lock`, so parallel workers never collide.
- MCP tests look fields up by name (`src/json.ts`): pin a rule, not the nesting of the answer.
- Tags: `@smoke`, `@writes`, `@slow` (labs, many checks), `@production` (production-only config; the PR stack job skips it),
  `@issue-N` (issue N in nayanjaiswal1/lms).

## Known bugs as expected failures

A test for a bug asserts the **correct** behaviour. While the issue number is in `OPEN_ISSUES` (`src/issues.ts`) it is an expected
failure. When the fix lands the test "passes unexpectedly" and the run goes red: remove the number, and the test becomes a
guard. For a partly fixed issue use `stillOpen(794, 'what is broken')` on the broken part, then change it to `issue(794)`.

## CI (`.github/workflows/e2e.yml`)

- Pull requests touching `e2e/`, `backend/` or `frontend/`: `npm run check`, plus the `stack` job, which builds the PR, publishes
  the lab-free bundles, runs a k6 load smoke (`load/smoke.js`) and the visitor project, and fails on a database permission error.
- Every night and on demand: the visitor project against sadhaklab.in. No other role runs in CI.
- `retries: 2` with `failOnFlakyTests`: a flaky test fails the run.

## Limits

- Guessed labels, never confirmed on a live page: the running-lab control (`/stop lab|end lab|open terminal/`), the 2FA code field
  and some staff-console labels. Signed-in roles and MCP answer shapes have not been confirmed by CI.
- Some checks skip when the account lacks data (no notebook pages, does not follow the LeetCode 150 Roadmap).
- Issues with no test, because a browser test cannot judge them or they need data it cannot set up: #559, #574, #596, #601-#603,
  #614, #618, #624, #646, #648-#650, #662, #666-#668, #675, #688, #691, #692, #695, #696, #700, #701. The `/mcp` setup page is
  blocked by robots.txt.
