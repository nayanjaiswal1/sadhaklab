CREATE FUNCTION public.app_user_id() RETURNS uuid
    LANGUAGE sql STABLE PARALLEL SAFE
    AS $$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;

DO $$
DECLARE
    in_org constant text := '(SELECT public.app_org_id()) IS NULL OR org_id = (SELECT public.app_org_id())';
    me constant text := '(SELECT public.app_user_id())';
    t text;
    mine text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'change_requests',
        'code_fingerprints',
        'content_reports',
        'contests',
        'discussion_threads',
        'gitlab_commit_files',
        'gitlab_commits',
        'gitlab_merge_requests',
        'gitlab_objects',
        'group_admissions',
        'group_applications',
        'group_grading',
        'group_invitations',
        'groups',
        'homework',
        'mentor_availability_exceptions',
        'mentor_availability_rules',
        'mentor_sessions',
        'messages',
        'project_applications',
        'project_assignments',
        'project_checkpoints',
        'project_design_proposals',
        'project_originality_reports',
        'project_requirements',
        'project_team_checkpoints',
        'project_teams',
        'similarity_flags',
        'workspace_projects'
    ] LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY tenant_isolation ON public.%I USING (%s)', t, in_org);
    END LOOP;

    FOR t, mine IN VALUES
        ('ai_providers', 'user_id = ' || me),
        ('ai_task_models', 'user_id = ' || me),
        ('assessment_attempts', 'user_id = ' || me),
        ('coding_problem_bookmarks', 'user_id = ' || me),
        ('coding_problem_help', 'user_id = ' || me),
        ('coding_problem_submissions', 'user_id = ' || me),
        ('notifications', 'user_id = ' || me),
        ('conversations', me || ' IN (requester_id, counterpart_id, assigned_to)'),
        ('calendar_events', 'created_by = ' || me || ' OR EXISTS (SELECT 1 FROM public.calendar_event_attendees a WHERE a.event_id = calendar_events.id AND a.user_id = ' || me || ')')
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY tenant_or_own ON public.%I USING (%s OR %s)', t, in_org, mine);
    END LOOP;

    FOREACH t IN ARRAY ARRAY['org_auth_config', 'org_domains'] LOOP
        EXECUTE format('DROP POLICY tenant_read ON public.%I', t);
        EXECUTE format('CREATE POLICY tenant_read ON public.%I FOR SELECT USING (%s)', t, in_org);
    END LOOP;

    FOR t IN SELECT relname FROM pg_class WHERE relrowsecurity AND relnamespace = 'public'::regnamespace
             AND relname NOT IN ('webhook_endpoints', 'webhook_deliveries') LOOP
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    END LOOP;
END $$;
