UPDATE public.project_team_members SET sync_status = 'removing' WHERE sync_status IN ('suspending', 'suspended');
ALTER TABLE public.project_team_members DROP CONSTRAINT project_team_members_sync_status_check;
ALTER TABLE public.project_team_members ADD CONSTRAINT project_team_members_sync_status_check
    CHECK (sync_status IN ('pending', 'synced', 'failed', 'removing'));
ALTER TABLE public.project_team_members DROP COLUMN gitlab_user_id;
