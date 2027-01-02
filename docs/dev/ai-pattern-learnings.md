# AI pattern learnings

Mistakes AI-written code made in this repo, each with the correct pattern. Add a line when you find a new one.
Browser and CSS traps are in [frontend-gotchas.md](frontend-gotchas.md).

## Concurrency and writes

- **Unlocked counter.** Read-then-compare against a cap lets two requests both pass. Use `FOR UPDATE` or
  `UPDATE ... WHERE count < cap RETURNING`, as in `mentoring.LockCouponForCheckoutTx`.
- **Lock released too early.** The check and the write it protects must be in one transaction; locking only the read fixes nothing.
- **Multi-statement write without a transaction.** Use one, and consume a token in the same transaction as the action it allows.
- **Loop across packages that stops on the first error.** That is not atomic, it only discards finished work. Continue, save what
  succeeded, join the errors, and make each write safe to repeat.
- **Unbounded fan-out.** A loop that queues jobs, Pods or API calls names its in-flight limit, placed before the first stage that uses
  the scarce resource. Waiting for capacity returns `jobs.RetryAfter`; it never holds a worker or spends a retry.

## Errors

- **Swallowed write error** (`_ = call()`, `.catch(() => {})`). Log best-effort writes; return errors of reads that feed a response.
- **Branching on a zero value after a dropped `Scan` error.** Check the error first, or a database failure becomes a wrong answer.
- **Authorization helper that fails open.** Return the error and deny on it; never read "unknown" as "no restriction".
- **Unchecked assertion on stored or model JSON.** Decode into a struct and return the error.

## Security and privacy

- **Role-string check.** Authorize with permission codes ([rbac.md](../core/rbac.md)); a label is for display and rank.
- **Membership insert without its role.** Call `sysrole.Sync` in the same transaction, and test that the `user_roles` row exists.
- **Hidden in the UI, open on the API.** Guard the route first, then derive the navigation item from the same codes (`ACCESS`).
- **"The caller is trusted" instead of input checks.** Any configured URL that the server connects to goes through the kit's
  `netguard`, which checks the address at dial time, because DNS can change after validation.
- **Cross-organization data.** Put the organization in the query. Never show a table without `org_id` in an organization admin view.
  An id from the request is a claim to verify, not a key to use.
- **No rate limit on a costly handler.** A handler with real exec or database cost gets its limit in the same change.
- **Model call without consent.** Every model call goes through the backend, behind `privacy.RequireAIConsent` or
  `EnforceAIConsent`. A feature that stores identifying data names its retention window in the same change.

## Money

- **Side effect before intent.** Save the intent (`refunding`) before calling the gateway, or a crash loses track of the refund.
- **Dedupe that means "seen".** Skip a webhook only when it was fully handled (`processed_at`); answer non-2xx on a retryable failure.
- **Writer and reader never tested together.** When one function reads what another wrote, one test runs both.

## Lists and reuse

- **Unpaginated list.** Every growing list takes `limit` and `offset` with a default and a maximum; copy `ListPublicCourses` in
  `courses/repo.go`. A canvas or graph view without pages takes a fixed high `LIMIT` instead.
- **Foreign pattern.** Look for the package's own way of doing it before importing another package's.
- **Copied helper, comparator or env default.** Extract on the second use; read an env var in one exported constant.
- **Dead wrapper.** Delete the endpoint wrapper and action together with the UI that used them.

## Contracts

- **Frontend type that the backend never sends.** Check field names against the Go JSON tags.
- **Column without a writer.** Grep the Go code, SQL triggers and migrations for its writer before relying on it.
- **Doc that describes an unbuilt feature.** Mark it "not built" until the route exists. A column is not a feature.
- **"Upgrade path" in a comment taken as a design.** Check it can work first (a wildcard certificate covers one DNS label, for example).
- **Workaround whose comment names the right fix.** Do the right fix now unless the need is really uncertain.

## Tests

- **No database test.** SQL that never ran is broken SQL. Repo code is tested with `internal/testdb` from its first change.
- **Test that writes to real content.** Write only to `t.TempDir()`. A scaffolding command refuses to overwrite existing files.
- **Expected failure for any reason.** An "it must fail" check proves nothing unless it checks the reason.
- **Test of a copy.** Call the production function, never a re-implementation.
