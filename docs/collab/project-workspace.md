# Project Workspace

A workspace is a team project that runs like a small company project. An owner posts a vague requirement, people apply
through a share link, and the team clarifies it into an agreed brief, plans work items, writes and approves feature docs,
and ships with GitLab, sprints and releases. Routes and tables are in `docs/index/` and `docs/erd.*`; the code is the
reference for limits and formulas.

## Where it lives

| Part | Place |
|---|---|
| Domain code | `backend/internal/workspace`: `middleware.go` (roles, status gate), `statemachine.go` (every allowed transition), `sod.go` (separation of duties), `models.go` (status sets, limits), `service_*.go`, `repo_*.go` |
| Org invites for a project | `backend/internal/orgs/invite_project.go`; `Join` in `invite.go`; removal cascade in `member.go` |
| GitLab | `backend/internal/gitlab/service_workspace_provision.go`, `service_webhook.go`, `WorkItemLinker` in `service.go`; the workspace side is `workspace/service_gitlab.go` |
| Project wiki space | `backend/internal/wiki/service.go` (`canAccessProjectSpace`, `CreateProjectSpaceTx`) |
| Pages | `frontend/app/(app)/workspaces/`, public `/join/[token]` (allowlisted in `frontend/proxy.ts`), `frontend/components/workspace/`, `frontend/lib/workspace/` |
| Group projects (staff) | `/groups/projects`, `/groups/projects/new`, `/groups/[groupId]/projects/[projectId]`; API prefix `/api/group-projects` |
| Jobs (`backend/cmd/server/main.go`) | `workspace.purge_interests`, `workspace.brief_reminder`, `workspace.doc_review_reminder`, `workspace.inactivity_sweep`, `workspace.manager_digest`, `workspace.ai_weekly_summary`; one-off: project invite email, GitLab sync |
| Limits | `WORKSPACE_*` env vars, read into `config.WorkspaceLimits` |

## Rules

### Access and tenant isolation

- **The project role is read live on every request and never cached**, so a removal takes effect at once. The lookup joins
  an active `org_members` row and matches the caller's organization.
- A bad id, another organization's workspace or a non-member gets 404, so existence does not leak. An active member below
  the needed role gets 403. A mutation in an organization that is not active gets 409.
- Roles are owner, manager, member and viewer. Track lead is not a role: it is the member a track names as its lead, and it
  adds rights in that track only.
- `projects.create` lets a person create a workspace. `projects.oversee` makes the holder an effective owner of every
  workspace in the organization.
- **The URL parameter is `{workspaceID}`, never `{id}`**: `RequireOrgMember` reads `{id}` as the organization id.
- Every item query filters by `project_id`, so an item id from another workspace finds nothing.
- The share token is masked for everyone but the owner and overseers. Member emails go to manager and above only. Viewers
  and members do not get other people's metrics or time logs.
- Wiki project spaces follow the project role: a viewer reads, a member creates and edits, deleting needs more, and an
  overseer can do all of it.

### Separation of duties

- `sod.go` is the only place for this check, and no role bypasses it, not even owner or overseer.
- Nobody approves their own doc, reviews their own code or tests their own work. A reviewer or tester on an item cannot also
  be its developer.
- `team_size_min` is at least 2, so a brief always has a possible second approver.

### Project status

- The machine: draft -> recruiting or cancelled; recruiting -> active or cancelled; active -> paused, completed or cancelled;
  paused -> active or cancelled; completed and cancelled -> archived.
- `ProjectStatusGate` uses the named status sets in `models.go`: planning is draft, recruiting and active; work is active
  only; discussion adds paused; feedback is completed only.
- Publishing needs a requirement of at least 50 characters. Starting needs the minimum team (the owner does not count), at
  least one track, and a GitLab team when GitLab is on. Completing is refused while an item is in progress, in review or in
  testing.
- Completing opens a 14 day feedback window and archives the repository, best effort.

### Recruiting

- The public page sends no-referrer, noindex and no-store headers. An unknown token and a draft, cancelled or archived
  project give the same 404.
- **Every valid submission gets the same 202**, and no email is sent on submit, so the form cannot be used to find out who
  applied or to send mail to strangers. Seats full and deadline passed show on the page itself.
- The form has a honeypot field, a small body limit and rate limits per IP, email and project. The portfolio URL is stored
  but never fetched.
- There is one row per project and email. A new submission rewrites it only while it is `new`, or 30 days after a rejection,
  and never overwrites a row that belongs to another signed-in user. A signed-in applicant's name and email come from the
  account, not the form.
- Accepting an active organization member creates a `project_members` row with status `invited`, and the person must agree in
  the app. Anyone else gets an organization invite as `learner`, valid 7 days.
- `Join` links the new member to the project in its own transaction, so there is no reconcile job. It requires the verified
  email to match every invite (a forwarded link is useless), never lowers an existing role, and skips the project part when
  the project is no longer recruiting or active.
- Seats in use are active and invited managers and members, plus accepted interests without an invite or with one still
  pending. Owner and viewers do not count. The count runs under `FOR UPDATE` on the project row.
- **Privacy:** the purge job deletes rejected, unanswered and expired interests after 90 days, and clears message and
  portfolio of people who joined. Deleting an account removes its interests by user id or email.
- AI ranking runs only when an owner or manager asks. The prompt carries no name or email, and only the host of the portfolio
  URL.

### Requirement and brief

- The requirement is published as written. Turning it into a brief is the team's first task.
- The brief is agreed only when the owner **and** a different manager or track lead approved the same wiki version for the
  current requirement version. The check runs under the project lock.
- Changing the requirement bumps its version, moves an agreed brief back to clarifying, reopens every approved feature doc
  and marks the tasks below with `spec_changed_at`.
- A new question is compared with existing ones by trigram similarity. The owner can answer at any time; a manager may record
  an assumption only after 5 days without an answer.

### Work items

- Hierarchy: an epic or bug at the top; an epic holds features and bugs; a feature holds tasks and bugs; a task or bug holds
  subtasks. Epics need manager; features need manager or the lead of their track.
- **Keys come from an `UPDATE` of `item_seq` inside the create transaction, never `MAX + 1`**, so two creates cannot get the
  same key. The prefix is 2 to 6 capitals, unique per organization, and locked once an item exists.
- `epic_id` and `feature_id` copy the ancestors and must change together with `parent_id`, so roll-ups need no recursion.
- Edits send the `version` they read. A stale version gets 409 with the current row (`ActionResult.conflict` in the frontend).
- **Every status change goes through `transitionTx`**, which checks the gates and writes `work_item_events`. The dashboard is
  computed from those events, so a direct `UPDATE` breaks the metrics.
- Epic and feature status is a roll-up of the children. Only `wont_do` is set by hand, by manager and above.
- Leaving `todo` needs an active project and an agreed brief. A task also needs its feature doc approved; bugs and subtasks do
  not. Starting needs an owner, no open blocker and room under the WIP limit; S1 bugs skip the WIP limit.
- `blocked` needs a reason and the blocking item. `wont_do` and `reopened` need a reason. `done` is set by the tester; without
  a tester, by an assignee who is not a developer, or by manager and above.
- Only a `todo` item whose single event is its creation can be deleted. Everything else is archived, so history stays.
- An item has one owner, enforced by a partial unique index. A member can only take an ownerless item, in a track they were
  approved for, after the required onboarding steps.
- Links: `blocks` must stay free of cycles; an item has at most one original, and marking a duplicate closes it as `wont_do`.

### Feature docs

- Creating a feature creates its spec page in the same transaction. Submitting needs a reviewer.
- A review names the page version it read, and a stale one is refused (`ErrStaleDocVersion`). The doc is approved when all
  current reviewers approved the same version. Someone who wrote a version since the last approval cannot approve.
- Editing an approved page reopens it through a hook in the wiki's own transaction. Tasks in progress are flagged, not
  blocked.

### GitLab

- MindForge owns tickets; GitLab holds code, merge requests and CI. There is no issue sync. Links come from keys such as
  `PAY-123` in branches, commits and merge requests.
- A webhook only resolves keys with the prefix of the workspace that owns the team. The author must be an active member to
  link, and the item's owner or developer to move its status.
- Automation only moves an item forward: work starts it, an open merge request moves it to review, and all linked merge
  requests merged with a green pipeline move it to testing. A move that fails a gate is logged and skipped.
- A failed reviewer sync sets `sync_status = 'pending'` and a job retries it.
- Team membership is checked again in the `gitlab` package, not only by the workspace route guard.
- Handoff is for the owner of a completed workspace, and only as a fork.

### Group projects

- One `project_assignments` row is shared by several team workspaces through `workspace_projects.assignment_id`, so template,
  checkpoints, originality scans and dashboards are defined once. `group_id` is NULL for a project that started as a
  workspace.
- Creating a team workspace needs `projects.manage` and mentor access to the project's group. Every member must be a student
  of that group or one below it.

### Leaving

- Leaving and removal run in one transaction: membership, tracks, assignments on open items and led tracks are all cleared.
  GitLab access is revoked after the commit, best effort.
- A person who leaves the organization, is suspended or deletes the account loses access to every provisioned repository:
  `gitlabaccess` marks the roster row `removing` or `suspending` and queues `gitlab.sync_members` in the same transaction.
  GitLab being down blocks nothing; the job retries and the sweep every 30 minutes picks up what is left. Reactivating a
  suspended person gives the access back; a removed person is added to a team again by hand.
- The owner cannot leave and must hand over first. Removing a person from the organization clears their workspaces too, but
  workspaces they own stay as they are, with a logged warning.

### Sprints, releases, time and feedback

- Sprints are optional and at most 28 days. They cannot overlap (exclusion constraint) and only one is active. Starting stores
  `sprint_commitments`; closing must send open items to a planned sprint or to the backlog.
- A release goes from planned to frozen (and back) to released. A frozen one takes only bugs. Releasing needs every feature done or `wont_do`, and stores the items and doc versions, so
  later edits do not change what was shipped.
- People log time only for themselves: 1 to 720 minutes, at most 1440 a day, no more than 7 days back.
- Peer feedback needs a shared item. The rated person sees only an average and the comments, after the window closes and with
  at least 3 raters, so nobody can tell who wrote what. Owner and overseers see single ratings; managers see none.

### Dashboard and AI

- Numbers are computed live. Manager and above see everyone, a lead their track, a member their own row, a viewer no people. A
  filter outside that scope gets 403. Logged time and GitLab activity are shown side by side and never combined.
- The daily digest writes `workspace_digests` once per project and day, so a retry sends nothing twice.
- AI only suggests; a person confirms every write. Look in `workspace_ai_cache` before a call, wrap every user text with
  `delimited()`, and use JSON mode. The assignee suggestion is rate limited instead of cached, because it reads live load.
- CSV cells go through `httputil.CSVCell`, which stops formula injection.

### Concurrency

- A lock covers both the check and the write, in one transaction. Seats and brief approval lock the project row; the WIP limit
  locks the owner's `project_members` row.
- Changes to links and parents take `pg_advisory_xact_lock` on `work_item_graph:<project>`, so two requests cannot build a
  cycle together. The daily time limit uses the same kind of lock per user and day.
- Use transaction-scoped locks and `SET LOCAL` only. Session-scoped ones are not safe behind a transaction-mode pooler.
- **Data-loss warning:** migrations run when the backend starts, and the local `DATABASE_URL` may be the production database.
  Check it before starting the backend. Test with `internal/testdb`.
- A migration that alters an existing table sets `SET LOCAL lock_timeout = '5s'`. `CREATE INDEX CONCURRENTLY` cannot be used,
  because each file runs in a transaction.

## Data

- `project_requirements` and `project_applications` are left from the deleted marketplace; no Go code reads them for
  workspaces.
- Wiki versions live in `content_versions`. Approval columns store the page's version number.

## Limits and open problems

- Accepting an existing organization member can count the seat twice: the interest stays `accepted` with no invite
  (`CountAcceptedPendingInterests`; nothing calls `MarkInterestJoined`).
- `Join` checks that the inviter may grant the role, so an invite from a workspace owner or manager whose organization role is
  learner fails.
- The automatic move to testing runs the code review check as the person behind the event, who must be the owner or a
  developer. It is almost always refused and skipped.
- Lock order is not uniform: a move to `blocked` locks the item and then the graph, while `MoveWorkItem` does the reverse. The
  two can deadlock.
- The digest's health colour leaves out the release forecast, so it can differ from the dashboard. The `review_wait_days`
  setting has no effect.
- An item can still be added to a release that is already released, and the frozen check runs outside the transaction.
  Polished release notes stay cached after items change.
- A roll-up is refreshed only by a status change, not when an item is created, moved or archived.

## Not built

Watchers on items, a way to record a code review verdict in the workspace (metrics read `target = 'code'` rows that nothing
writes), and reminders for stuck onboarding (the dashboard
only lists those members).
