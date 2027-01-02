# 100 Days of DevOps: lab-ci gotchas

Behaviour of the CI/CD lab image that verifiers for days 46-55 of the [course](100-days-devops.md) depend on.

## S1 `lab-ci` (CI/CD block)

Image `mindforge/lab-ci:1` (`lab-images/lab-ci/`, synced by `scripts/content-sync.sh`): Gitea (sqlite, no SSH) plus
gitea-runner in host mode (label `ubuntu-latest:host`, capacity 3), actionlint, yamllint, shellcheck.

- Gitea and the runner are frozen in the image (`~/.ci-seed`: user `student`/`lab-student-pw`, org `actions`,
  registered runner) and copied to `~/.ci` on first use, so no migration or registration happens at lab start.
- No internet: `uses:` resolves against the lab's own `actions` org (`DEFAULT_ACTIONS_URL = self`), which holds
  composite stand-ins for `actions/checkout`, `upload-artifact`, `download-artifact`, `cache/restore` and `cache/save`
  (tags `v4`, `v4.2.0`). Artifacts are under `~/.ci/artifacts/<run id>/<name>/`, caches under `~/.ci/cache/`, which
  verifiers read directly. nodejs is there only because act evaluates `hashFiles()` with a node script.
- Helpers on PATH: `ci-up`, `ci-repo`, `ci-status`, `ci-logs`, `ci-latest` (JSON: every run of the branch head with
  jobs and steps), `ci-wait`.
- The push that first adds a workflow file creates two runs for the same sha: verifiers must use `any`/`all` over
  `.runs[]`, never `length==1`.
- Matrix job names list the keys alphabetically: `test (fast, UTC)`.
- A plain YAML scalar containing `: ` is invalid and Gitea silently ignores the whole workflow (`ignore invalid
  workflow` in `gitea/log`). Use `run: |`.
- `GITHUB_TOKEN` works on the releases API (with `permissions: contents: write`) but not the packages registry (401),
  so "publish" means a release with assets.
- `workflow_dispatch` works through `POST /repos/{o}/{r}/actions/workflows/{file}/dispatches`. Force-pushing a tag
  that already points at the same commit triggers nothing: delete the remote tag first.
- A verifier gets 10 s unless its task sets `verify_timeout_seconds` (max 120). `scripts/test-k8s-labs.py` assumes
  120 when unset, so it does not catch a slow verifier.
