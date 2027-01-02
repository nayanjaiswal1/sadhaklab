ALTER TABLE public.project_team_members ADD COLUMN gitlab_user_id bigint;
ALTER TABLE public.project_team_members DROP CONSTRAINT project_team_members_sync_status_check;
ALTER TABLE public.project_team_members ADD CONSTRAINT project_team_members_sync_status_check
    CHECK (sync_status IN ('pending', 'synced', 'failed', 'removing', 'suspending', 'suspended'));

UPDATE public.project_team_members m
   SET gitlab_user_id = c.gitlab_user_id
  FROM public.project_teams t, public.gitlab_connections c
 WHERE t.id = m.team_id AND c.org_id = t.org_id AND c.user_id = m.user_id;

UPDATE public.project_team_members m
   SET sync_status = CASE WHEN om.status = 'removed' THEN 'removing' ELSE 'suspending' END, sync_error = NULL
  FROM public.project_teams t, public.org_members om
 WHERE t.id = m.team_id AND om.org_id = t.org_id AND om.user_id = m.user_id
   AND om.status IN ('removed', 'suspended') AND m.sync_status <> 'removing';
