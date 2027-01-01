DO $$
DECLARE
    t text;
BEGIN
    FOR t IN SELECT relname FROM pg_class WHERE relrowsecurity AND relnamespace = 'public'::regnamespace LOOP
        EXECUTE format('ALTER TABLE public.%I NO FORCE ROW LEVEL SECURITY', t);
    END LOOP;

    FOREACH t IN ARRAY ARRAY['org_auth_config', 'org_domains'] LOOP
        EXECUTE format('DROP POLICY tenant_read ON public.%I', t);
        EXECUTE format('CREATE POLICY tenant_read ON public.%I FOR SELECT USING (true)', t);
    END LOOP;

    FOREACH t IN ARRAY ARRAY[
        'change_requests', 'code_fingerprints', 'content_reports', 'contests', 'discussion_threads',
        'gitlab_commit_files', 'gitlab_commits', 'gitlab_merge_requests', 'gitlab_objects',
        'group_admissions', 'group_applications', 'group_grading', 'group_invitations', 'groups', 'homework',
        'mentor_availability_exceptions', 'mentor_availability_rules', 'mentor_sessions', 'messages',
        'project_applications', 'project_assignments', 'project_checkpoints', 'project_design_proposals',
        'project_originality_reports', 'project_requirements', 'project_team_checkpoints', 'project_teams',
        'similarity_flags', 'workspace_projects',
        'ai_providers', 'ai_task_models', 'assessment_attempts', 'coding_problem_bookmarks', 'coding_problem_help', 'coding_problem_submissions',
        'notifications', 'conversations', 'calendar_events'
    ] LOOP
        EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON public.%I', t);
        EXECUTE format('DROP POLICY IF EXISTS tenant_or_own ON public.%I', t);
        EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
    END LOOP;
END $$;

DROP FUNCTION public.app_user_id();
