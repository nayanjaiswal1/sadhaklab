# Load and accessibility gates

k6 and axe checks. The load gate runs in the `stack` job of `.github/workflows/e2e.yml` on same-repo, non-draft pull requests
that touch `e2e/`, `backend/` or `frontend/`.

## Where it lives
`e2e/load/smoke.js`, `e2e/load/site.js`, `e2e/tests/visitor/a11y.spec.ts`, `scripts/staging.sh`, `scripts/cpu-per-request.sh`,
`k8s/local-cluster-setup/monitoring/load-test-dashboard.json` (Grafana "MindForge load test").

## Rules
- `smoke.js` creates and publishes its own test: never point it at production.
- Thresholds: login p95 < 1 s, course list p95 < 300 ms, attempt submit p95 < 500 ms, checks > 99%. Attempt and lab have
  their own check rates, so thousands of course requests cannot hide a failure there.
- Lab start (p95 < 5 s, every check must pass) runs only with `LAB_ID` (CI: the dev seed's published code lab). A code lab
  needs no sandbox and a sandbox lab answers before its Pod exists, so Pod start time is never measured
  (`scripts/e2e-dev-lab.sh` waits for a real one).
- The author starts the labs (may open any) and only after the login scenario: same account, and too many sign-ins push out
  the oldest session.
- `PACE_SECONDS` pauses between requests (CI 0; `staging.sh test` 0.5 and `LIMIT_SCALE=3`, because the copy has live CPU
  limits and shares the box).
- Accessibility: any serious or critical WCAG 2.1 AA violation on the listed pages fails; iframes (Turnstile) excluded.

## Steps
```bash
k6 run -e API_URL=http://localhost:8080 -e LEARNER_EMAIL=... -e AUTHOR_EMAIL=... -e SMOKE_PASSWORD=... \
  -e CAPTCHA_BYPASS_SECRET=... -e LAB_ID=<lab id> e2e/load/smoke.js
bash scripts/staging.sh load     # site.js: home 2/s, course page 8/s, course API 30/s for a minute
sudo bash scripts/cpu-per-request.sh > docs/qa/cpu-per-request-$(date +%F).md   # on the k3s node
```
`HOME_RATE`, `COURSES_RATE`, `API_RATE`, `DURATION` change `load`. Run it twice on a fresh copy and read the second run.
Baseline CPU: [cpu-per-request-2026-12-25.md](cpu-per-request-2026-12-25.md).

## Check
- A pass is no failed probes and throttling near 0. Raise `PUBLIC_RATE_LIMIT_MAX` and `AUTH_RATE_LIMIT_MAX` on the stack
  under test first, or the run measures 429s.
- A container can be throttled at low average CPU (limits are handed out per 100 ms slice): compare throttled share with the
  CPU panel before changing a limit.

Results, 26 Dec 2026, one frontend copy, no failures:

| Load | Home page, typical / p95 | Course page, typical / p95 |
|---|---|---|
| 10 pages/s, warmed up | 0.19 s / 0.36 s | 0.08 s / 0.24 s |
| 25 pages/s, right after start | 3.8 s / 10.0 s | 2.3 s / 5.7 s |
| 25 pages/s, right after start, two copies | 1.0 s / 7.0 s | 0.6 s / 5.9 s |

Tenant isolation: [tenant-isolation-checklist.md](tenant-isolation-checklist.md).
