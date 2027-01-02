# Tenant row security

A second lock on organization data, inside PostgreSQL. The first lock is the code: every query filters by `org_id`. If a query
forgets the filter, the database hides other organizations' rows. It does not stop SQL injection, which could change `app.org_id`.

## Where it lives

- `backend/internal/tenant` (scope in the Go context, `BindConn`), `backend/internal/db/pool.go` (runs it on every acquire).
- Policies: migrations `032`, `037` and `038`.
- The live backend connects as the restricted role `mindforge_app` (`scripts/harden-datastores.sh`). Policies are forced, so they also
  bind a schema owner that is not a superuser. Only a superuser skips them.

## Flow

1. Sign-in puts the organization and user in the context (`auth.SetClaims`). `RequireOrgMember` replaces the organization with the one
   in the URL after checking membership.
2. When a query takes a connection, `BindConn` sets `app.org_id` and `app.user_id` on it, only if they changed.
3. A policy allows a row when `app.org_id` is empty or equals the row's `org_id`. Some also allow the user's own rows.

| Who | `app.org_id` | Sees |
|---|---|---|
| Signed-in request, MCP connection, SCIM token | the organization | that organization's rows |
| Signed-in user without an organization | all-zero id | only own rows, where the table allows them |
| Jobs, sign-in and public pages, webhooks (`tenant.AllOrgs`) | empty | everything |
| `RequirePlatformRole` routes, `tenant.AllOrgsHandler` routes | empty | everything |
| Code whose context names no scope | not set | the query fails: `tenant: context has no organization scope` |

## Rules

- Seeing everything must be asked for. A bare `context.Background()` fails. Work that outlives a request uses
  `context.WithoutCancel(ctx)` to keep its scope, or `tenant.AllOrgs` if it really spans organizations.
- Code that asks for `tenant.AllOrgs` inside a request must itself filter by user, group, course or code.
- A notification belongs to its subject's organization, which may not be the sender's, so it is written inside `tenant.InOrg`.
- A hidden row gives no error, only missing data. Where a hidden row would read as "no rule", ask for all organizations
  (`orgpolicy.LoadFrom`, `ssoRequired`).
- If setting the scope fails, the connection is dropped and the query fails.
- Do not add PgBouncer in transaction mode: it shares connections between requests and would mix organizations
  ([database-scaling.md](../ops/database-scaling.md)).

## Protected tables

Every table with `org_id`. Default rule: read and write own organization only; rows without an organization are hidden.
The exceptions:

| Tables | Rule |
|---|---|
| Learner, lab, billing and AI-key tables with a person's rows (the `tenant_or_own` lists in `037` and `038`) | own organization, or the user's own row from any organization |
| `conversations`, `calendar_events`, `path_buddies`, `path_buddy_links` | also the people taking part: requester, counterpart, assignee, attendee, buddy |
| `lab_attachments` | also the learner of the session and the mentor |
| `auth_tokens` | also tokens without an organization (invites, password resets) |
| `wiki_pages` | visible when its wiki space is visible |
| `audit_logs` | insert is open: a certificate for another organization's course is logged for that organization |
| `ai_providers`, `ai_task_models` | the site's own rows are hidden from all but platform staff; the model store loads them itself |

**Shared tables: everyone reads, only the owner organization writes.** Learners take other organizations' courses, and permission
checks read these rows before the new organization is active. For reading them, the filter in the code is the only protection.

`courses`, `course_bundles`, `course_faqs`, `course_output_questions`, `course_revision_content`, `org_course_pins`,
`lesson_videos`, `assessments`, `questions`, `question_categories`, `skill_targets`, `session_credit_packs`, `lab_definitions`,
`lab_blocks`, `lab_recipes`, `org_members`, `roles`, `user_roles`, `user_permission_overrides`, `org_settings`,
`org_feature_flags`, `user_feature_flags`, `paths`, `content_assignments`, `feedback`, `jobs`.

Wider writes: `paths` (also its creator, or a path without an organization), `content_assignments` (also without an organization),
`feedback` (also its author), `jobs` (anyone queues; change and delete in the own organization only).

Not forced on the schema owner: `webhook_endpoints`, `webhook_deliveries`, `product_events_daily`. Their trigger functions run as the
owner, because an enrolment or progress in another organization's course must still count for that organization.

## Tables left out

None. A table with `org_id` that must stay out is listed here in backticks, with the reason.

## Steps: add a table

`TestOrgTablesAreProtectedOrListed` fails for a table with `org_id` that is neither protected nor in "Tables left out".

1. Find every use: `grep -rnE '(FROM|JOIN|INTO|UPDATE) <table>' backend/internal`, and its triggers in `backend/db/migrations`.
2. For each, confirm the row's organization is the request's, or that the code runs without one. If you cannot show it, leave the
   table out and list it above.
3. In a new migration, with the reverse in its `.down.sql`:

   ```sql
   ALTER TABLE public.my_table ENABLE ROW LEVEL SECURITY;
   ALTER TABLE public.my_table FORCE ROW LEVEL SECURITY;
   CREATE POLICY tenant_isolation ON public.my_table
       USING ((SELECT public.app_org_id()) IS NULL OR org_id = (SELECT public.app_org_id()));
   ```

4. If its rule is not the default one, add it to the tables above.
5. In `backend/` run `TESTDB_RESTRICTED=1 go test ./...`, as CI does. Most service tests set no organization, so they check grants and
   triggers, not step 2.

## Undo: switch it off in an emergency

Sign: a page is empty or says "not found" for data that exists, or the log shows `new row violates row-level security policy`.
As the schema owner, effective at once, no data changes, and `ENABLE ROW LEVEL SECURITY` turns it on again:

```sql
ALTER TABLE public.org_invites DISABLE ROW LEVEL SECURITY;  -- one table

DO $$ DECLARE t regclass; BEGIN                             -- all tables
  FOR t IN SELECT oid FROM pg_class WHERE relrowsecurity AND relnamespace = 'public'::regnamespace LOOP
    EXECUTE format('ALTER TABLE %s DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
```

Rolling back to an older image: one from before `038` needs `038_tenant_row_security_all.down.sql` run, or checkout, leaderboards and the
email log break. One from before `037` also needs `037_tenant_row_security_wider.down.sql`, because it does not set `app.user_id`.

## Check on staging

`staging.sh check` uses the owner, so it proves only that the migration applies. On the ideapad, in a checkout of the commit to
try, with its images in k3s:

```bash
bash scripts/staging.sh up
bash scripts/harden-datastores.sh stage users
bash scripts/staging.sh up      # the backend now connects as mindforge_app
bash scripts/staging.sh test    # also fails on "violates row-level security" in the backend log
bash scripts/staging.sh down
```

Before `down`, open the changed pages with the demo accounts and compare with the live site: a wrongly hidden row shows as an empty
page, not as an error.

## Limits

- `pg_dump` must run as a superuser, as the backup scripts do. Any other user stops with an error.
- Changing the organization or user of a pooled connection costs one extra round trip.
