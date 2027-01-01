# Tenant row security

A second lock on organization data, inside PostgreSQL. The first lock is still the code: every query filters by
`org_id`. If a query forgets that filter, the database itself now hides other organizations' rows on the tables below.

The live backend connects as the restricted role `mindforge_app` (`scripts/harden-datastores.sh`). The rules are forced, so
they also bind a schema owner that is not a superuser: the dev databases and the e2e run. Only a superuser skips them.

## How it works

1. Sign-in puts the request's organization and user in the Go context (`auth.SetClaims`). `RequireOrgMember` replaces the
   organization with the one in the URL, after checking membership.
2. When a request takes a database connection, the pool sets `app.org_id` and `app.user_id` on it (`internal/tenant`,
   `BindConn`). The connection remembers its last values, so the extra round trip happens only when they change.
3. The policy on each table allows a row when `app.org_id` is empty or equals the row's `org_id`. Some tables also allow
   the user's own rows from another organization.

| Who | `app.org_id` | Sees |
|---|---|---|
| Signed-in request | the organization | that organization's rows |
| MCP connection, SCIM token | its organization | that organization's rows |
| Signed-in user without an organization | all-zero id | only own rows, where the table allows them |
| Jobs, sign-in and public pages, payment and GitLab webhooks | empty | everything |
| Code whose context names no scope | not set | the query fails with `tenant: context has no organization scope` |
| Platform staff routes (`RequirePlatformRole`), routes marked `tenant.AllOrgsHandler` | empty | everything |

**Seeing everything must be asked for.** Jobs and sign-in need rows of every organization, so the server starts them, and
every HTTP request, with `tenant.AllOrgs`; signing in then narrows the request. Code that starts from a bare
`context.Background()` gets an error, not every organization's rows. For background work that outlives a request, keep the
scope with `context.WithoutCancel(ctx)`, or use `tenant.AllOrgs` if it really spans organizations. **Failing to set the
value is closed too:** the connection is dropped and the query fails.

Routes marked `tenant.AllOrgsHandler` work across a user's organizations: create or join an organization, accept or decline a group
invitation, accept a calendar invite, privacy export and account deletion, and the MCP action log. The Meet, Zoom and GitLab
sign-in callbacks use the organization that started them. Some functions ask for every organization themselves, because
their numbers or writes span organizations: course checkout (coupon limits, a reused purchase), leaderboards and a learner's
XP and badges, a group's dashboard, the AI budget, the email log, study-buddy links, the referral code lookup, generated
knowledge checks, moving learners' lab sessions to a new course release, and revoking a user's MCP connections. Each of them
filters by user, group, course or code. A notification belongs to the organization of its subject, which may
not be the sender's current one, so it is written inside `tenant.InOrg`.

This does not stop SQL injection: injected SQL could change `app.org_id`. It protects against a forgotten filter.

## Protected tables (migrations 032, 037 and 038)

| Tables | Rule |
|---|---|
| `webhook_endpoints`, `webhook_deliveries`, `scim_tokens`, `org_invites`, `org_change_requests`, `org_data_exports`, `org_retention`, `org_meeting_connections` | read and write own rows only |
| `coupons`, `gifts`, `earnings`, `payouts`, `payout_methods` | read and write own rows only |
| `ai_drafts`, `tutor_memory`, `wiki_spaces` | read and write own rows only |
| `gitlab_installations`, `gitlab_connections`, `gitlab_webhook_events` | read and write own rows only |
| `audit_logs` | read, change and delete own rows only; insert is open, because a certificate for a platform course is logged for the course's organization |
| `org_auth_config`, `org_domains` | read and write own rows only. A hidden rule would look like "no rule", so the two checks that need another organization's rules (`orgpolicy.LoadFrom`, `ssoRequired`) ask for all organizations themselves |
| `groups`, `group_admissions`, `group_applications`, `group_grading`, `group_invitations`, `homework` | read and write own rows only |
| `messages`, `discussion_threads`, `content_reports`, `change_requests` | read and write own rows only |
| `mentor_sessions`, `mentor_availability_rules`, `mentor_availability_exceptions` | read and write own rows only |
| `contests`, `code_fingerprints`, `similarity_flags` | read and write own rows only |
| `workspace_projects`, `project_applications`, `project_assignments`, `project_checkpoints`, `project_design_proposals`, `project_originality_reports`, `project_requirements`, `project_team_checkpoints`, `project_teams` | read and write own rows only |
| `gitlab_commits`, `gitlab_commit_files`, `gitlab_merge_requests`, `gitlab_objects` | read and write own rows only |
| `assessment_attempts`, `coding_problem_submissions`, `coding_problem_bookmarks`, `coding_problem_help`, `notifications` | own organization, or the user's own row from any organization |
| `ai_providers`, `ai_task_models` | own organization, or the user's personal keys. The site's own rows are hidden from everyone but platform staff; the model store loads all rows itself |
| `conversations` | own organization, or the user is the requester, the counterpart or the assigned person |
| `calendar_events` | own organization, or the user created the event or is on its attendee list |
| `content_release_approvals`, `content_release_approval_events`, `content_verify_jobs`, `course_assets`, `lab_ai_drafts`, `test_templates` | read and write own rows only |
| `ai_org_budgets`, `ai_org_month_spend`, `ai_usage_daily`, `product_events_daily`, `email_log`, `email_suppressions` | read and write own rows only; rows without an organization belong to the platform and are hidden |
| `purchases`, `invoices`, `subscriptions`, `affiliates`, `referrals`, `session_credit_ledger`, `mcp_connections`, `ai_usage_events` | own organization, or the user's own row |
| `lab_sessions`, `lab_recordings`, `lab_attachments`, `lab_usage_events`, `lab_abuse_flags`, `lab_capacity_rejections` | own organization, or the user's own session; a mentor also sees their own `lab_attachments` |
| `concept_attempts`, `learning_annotations`, `learning_jd_analyses`, `learning_questions`, `interview_prep_plans`, `interview_skill_scores`, `placement_attempts`, `revision_plans`, `revision_digests`, `daily_recommendations`, `course_wishlist`, `user_achievements`, `user_active_days`, `xp_events` | own organization, or the user's own row |
| `path_buddies`, `path_buddy_links` | own organization, or the user is one of the pair, or owns the link |
| `auth_tokens` | own organization, the user's own token, or a token without an organization (invites, password resets) |
| `wiki_pages` | the page's wiki space is visible |

**Shared tables: everyone reads, only the owner organization writes.** Learners take courses of other organizations, and
permission checks read these rows before the new organization is active, so a hidden row would be a wrong answer, not a safe one.

| Tables | Who writes |
|---|---|
| `courses`, `course_bundles`, `course_faqs`, `course_output_questions`, `course_revision_content`, `org_course_pins`, `lesson_videos`, `assessments`, `questions`, `question_categories`, `skill_targets`, `session_credit_packs` | own organization |
| `lab_definitions`, `lab_blocks`, `lab_recipes` | own organization |
| `org_members`, `roles`, `user_roles`, `user_permission_overrides`, `org_settings`, `org_feature_flags`, `user_feature_flags` | own organization |
| `paths` | own organization, the path's creator, or a path without an organization |
| `content_assignments` | own organization, or an assignment without one |
| `feedback` | own organization, or the author |
| `jobs` | anyone queues a job; change and delete only in the own organization |

For these tables the filters in the code remain the only protection against reading.

The functions behind the webhook triggers on `enrollments`, `purchases` and `certificates` run as the schema owner:
enrolling in another organization's course must still queue that organization's webhook. So `webhook_endpoints` and
`webhook_deliveries` are not forced on the owner. `record_product_event` works the same way for `product_events_daily`: a
learner's progress counts for the organization that owns the course.

## Tables left out

None. A table with `org_id` that must stay out is listed here in backticks, with the reason.

## Add a table

1. Find every use: `grep -rnE '(FROM|JOIN|INTO|UPDATE) <table>' backend/internal` and its triggers in `backend/db/migrations`.
2. For each use, confirm the row's organization is the request's organization, or that the code runs without one.
   A hidden row gives no error, only missing data. If you cannot show it, leave the table out.
3. A row without `org_id` is hidden from every request, unless the rule also allows the user's own rows.
4. In a new migration (and the reverse in its `.down.sql`):

   ```sql
   ALTER TABLE public.my_table ENABLE ROW LEVEL SECURITY;
   ALTER TABLE public.my_table FORCE ROW LEVEL SECURITY;
   CREATE POLICY tenant_isolation ON public.my_table
       USING ((SELECT public.app_org_id()) IS NULL OR org_id = (SELECT public.app_org_id()));
   ```

5. Add it to the table above and run the backend tests as the restricted role, as CI does: `TESTDB_RESTRICTED=1 go test ./...`.
   Most service tests pass no organization, so they check grants and triggers, not step 2.

`TestOrgTablesAreProtectedOrListed` fails for a table with `org_id` that is neither protected nor in "Tables left out".

## Switch it off in an emergency

Sign: a page is empty or says "not found" for data that exists, or the backend log shows
`new row violates row-level security policy`.

One table, as the schema owner, effective at once and without a restart:

```sql
ALTER TABLE public.org_invites DISABLE ROW LEVEL SECURITY;
```

All tables:

```sql
DO $$ DECLARE t regclass; BEGIN
  FOR t IN SELECT oid FROM pg_class WHERE relrowsecurity AND relnamespace = 'public'::regnamespace LOOP
    EXECUTE format('ALTER TABLE %s DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
```

The policies stay; `ENABLE ROW LEVEL SECURITY` turns them on again. No data changes either way.

## Try it on staging

`staging.sh check` uses the owner, so it proves only that the migration applies. On the ideapad, in a checkout of the
commit to try, with its images in k3s:

```bash
bash scripts/staging.sh up
bash scripts/harden-datastores.sh stage users
bash scripts/staging.sh up      # the backend now connects as mindforge_app
bash scripts/staging.sh test    # also fails on "violates row-level security" in the backend log
bash scripts/staging.sh down
```

Before `down`, sign in with the demo accounts and open: organization settings (webhooks, SCIM, meetings, domains, audit
log), invite and join, wiki, coupons, billing and payouts, and the platform staff pages. Compare each with the live site's
behaviour: a wrongly hidden row shows as an empty page, not as an error.

## Limits

- `app.org_id` lives on the database connection. PgBouncer in transaction mode shares connections between requests and
  would mix organizations: do not add it while these policies are on ([database-scaling.md](database-scaling.md)).
- `pg_dump` must run as a superuser, as the backup scripts do. Any other user stops with an error.
- An older backend image does not set `app.user_id`: after a rollback, users with several organizations miss their own rows
  from the other ones until the newer image is back or `038_tenant_row_security_all.down.sql` and `037_tenant_row_security_wider.down.sql` are run.
- After a rollback to an image from before 038, run its down file: checkout, leaderboards and the email log need code that came with it.
- The value now changes with the user, not only the organization, so most requests pay the round trip below.
- Cost, measured against a local PostgreSQL 16: nothing measurable when the connection already has the right
  organization, one extra round trip (about 0.09 ms) when it changes. Reading 50 audit rows took 0.13 ms instead of
  0.12 ms; counting 10,000 took 2.1 ms instead of 1.5 ms.
