# Live updates, discussions, access rules, cohort work and AI drafts

Rules and reasons for a group of small features. The code is the reference; `docs/index/` finds the routes.

## Live updates (`internal/realtime`)

- Database triggers call `pg_notify('user_events', 'user|kind|thread')`. One connection per replica listens and hands events
  to that replica's open `EventSource` streams. Postgres, not process memory, joins the replicas.
- An event says only that something changed. The page then reloads through the normal API, so no permission check is repeated
  here and a lost event costs nothing but time.
- After a reconnect every stream gets `sync`, which makes pages refetch. A user has at most 6 streams per replica. A stream
  ends after 15 minutes or when the login token expires, whichever is first, and the browser opens a new one.
- The listener opens its own connection. `LISTEN` does not work through a transaction-mode PgBouncer, so `DATABASE_URL` must
  then be a direct address for it.

## Course discussions (`internal/discussions`)

Only people enrolled in the course, or holders of `messaging.moderate`, can read and post. A person can post 30 times an
hour. Notifications use the `discussion.reply` category.

## Lesson access rules (`courses/access_rules.go`)

- A lesson can open some days after joining, or after an earlier lesson of the same course. A course can require other courses
  of the same organization; a cycle is refused, checked under an advisory lock per organization.
- A module's `starts_at` is enforced as its opening time.
- A locked lesson is sent without its content, storage key, lab, assessment or knowledge check, so hiding it does not depend
  on the page.
- People who can edit the course skip every rule.

## Daily recommendations and placement (`internal/adaptive`)

At most 5 items a day, at most 2 of them reviews, computed from saved answers with no AI call. A placement test needs at
least 5 questions and skips a topic only on 2 or more answers for it.

## Cohort work (`internal/cohort`)

- Peer reviewers are assigned in a ring, fewest reviews first, never one's own work. When there are too few people the result
  says how many reviews are short.
- Homework with submissions cannot be deleted.
- An application moves from pending or waitlisted to accepted or rejected. Rejecting needs a note, which the applicant gets.

## AI drafts (`internal/aidraft`)

- Output is always a draft, and a person publishes it. Flagged content needs a second confirmation. When the safety check
  cannot run, the draft counts as flagged.
- The solution of a coding draft runs against its own tests in the sandbox. If that fails, publishing needs the same explicit
  confirmation (`accept_warnings`).
- Publishing and its `audit_logs` row are one transaction, with the draft row locked, so a draft is published once.
- Lab drafts are not run here: run `mf verify` on the downloaded folder first.

## Lab setup after a restart (`labs/provision_resume.go`)

The server doing a setup holds a 30 second Redis lease and renews it every 10. The `lab.resume_provisioning` job runs each
minute and takes over setups with no lease, two tries in all. The provisioning timeout (`ProvisionTimeoutSeconds`, 3 minutes)
stays the last word.

## Paths with a shared start (`paths/cohort.go`)

`paths.shared_start_on` is the first day for everyone who joins later; people already on the path keep their date. The
progress line shows only groups of 5 or more, rounded to 10 percent, so nobody can be singled out.
