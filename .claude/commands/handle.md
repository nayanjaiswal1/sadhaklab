---
description: Ship work end to end: open the PR if none exists, fix CI, merge, confirm deploy, fixing root causes in a loop
argument-hint: "[PR number | branch] (default: PR of the current branch)"
---

Handle pull request: $ARGUMENTS

Goal: the change is merged to `master` and the merge commit is live on https://sadhaklab.in. Do not stop at "merged" or while
anything is red.

## 1. Find or create the PR
- With an argument, use it. Otherwise `gh pr view --json number,headRefName,baseRefName,state,mergeable,statusCheckRollup,url`.
- No PR, uncommitted work, or on `master`: check `git status` and `git log master..HEAD`. Review the work (`git diff`), branch
  off `master` if needed (`feat/`, `fix/`, `chore/` + short slug), commit with a conventional message (no Claude attribution),
  push, `gh pr create` with a conventional title and short body. Nothing to ship: say so and stop.
- Never touch the release-please version PR (merged by hand only). If it is the target, stop and say so.
- Resolve conflicts with `master` by merging or rebasing; never discard the other side.

## 2. Fix CI until green (loop)
1. `gh pr checks <n>`; for each failure `gh run view <run> --log-failed` and read the real error.
2. Fix the root cause in code. Banned: skipping or deleting a test, loosening an assertion, `--no-verify`,
   `continue-on-error`, `SKIP_*` flags, retry-until-lucky. A flaky test is a bug. Rerun only for infra failures (runner
   offline, network), and say so.
3. Follow `CLAUDE.md`. Run the matching check from `CONTRIBUTING.md` locally first.
4. Commit, push, `gh pr checks <n> --watch`, repeat. Also resolve open review comments.

## 3. Merge
Only when every check is green and the PR is mergeable, never on red or pending: `gh pr merge <n> --squash --delete-branch`.
Record the merge sha (`gh pr view <n> --json mergeCommit`).

## 4. Deploy (a merge deploys nothing; `docs/ops/release.md`)
- Only docs, `.github` or `.claude` changed: no deploy needed, say so and finish.
- Otherwise, on the ideapad (`ssh`, see `docs/dev/dev-box-runbook.md`), in a clean checkout of the merge commit:
  `bash scripts/content-sync.sh`, then `bash scripts/deploy-by-hand.sh`. It backs up the database first and takes about 15
  minutes: run it detached under `flock ~/mindforge-deploy.lock` with a log file, and read that log when it is slow or fails.
- Check `curl -s https://sadhaklab.in/api/version`: `commit` must start with the first 8 characters of the merge sha.

## 5. If the deploy failed (loop)
- Find the failing stage (staging check, migration, helm rollout, smoke test) in the log; do not guess.
- Fix forward in a new `fix:` PR from fresh `master`, root cause only, then repeat steps 2 to 4. Migrations must stay backward
  compatible. If the deploy rolled back, say so and fix the cause before retrying.
- Never disable a stage, edit production by hand, `kubectl delete` in `mindforge` or `mindforge-labs`, or run generated SQL
  fixtures against a non-dev database. If a fix needs that, a human secret or an approval: stop and report what is blocked.

## 6. Report
PR link, what was broken and the root cause of each fix, merge sha, `/api/version` output. State anything unresolved plainly.
