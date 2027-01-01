DO $$
DECLARE
    in_org constant text := '(SELECT public.app_org_id()) IS NULL OR org_id = (SELECT public.app_org_id())';
    me constant text := '(SELECT public.app_user_id())';
    t text;
    also text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'ai_org_budgets',
        'ai_org_month_spend',
        'ai_usage_daily',
        'content_release_approval_events',
        'content_release_approvals',
        'content_verify_jobs',
        'course_assets',
        'email_log',
        'email_suppressions',
        'lab_ai_drafts',
        'product_events_daily',
        'test_templates'
    ] LOOP
        EXECUTE format('CREATE POLICY tenant_isolation ON public.%I USING (%s)', t, in_org);
    END LOOP;

    FOR t, also IN VALUES
        ('affiliates', 'user_id = ' || me),
        ('ai_usage_events', 'user_id = ' || me),
        ('auth_tokens', 'org_id IS NULL OR user_id = ' || me),
        ('concept_attempts', 'user_id = ' || me),
        ('course_wishlist', 'user_id = ' || me),
        ('daily_recommendations', 'user_id = ' || me),
        ('interview_prep_plans', 'user_id = ' || me),
        ('interview_skill_scores', 'user_id = ' || me),
        ('invoices', 'user_id = ' || me),
        ('lab_abuse_flags', 'user_id = ' || me),
        ('lab_attachments', 'mentor_id = ' || me || ' OR EXISTS (SELECT 1 FROM public.lab_sessions s WHERE s.id = session_id AND s.user_id = ' || me || ')'),
        ('lab_capacity_rejections', 'user_id = ' || me),
        ('lab_recordings', 'user_id = ' || me),
        ('lab_sessions', 'user_id = ' || me),
        ('lab_usage_events', 'EXISTS (SELECT 1 FROM public.lab_sessions s WHERE s.id = session_id AND s.user_id = ' || me || ')'),
        ('learning_annotations', 'user_id = ' || me),
        ('learning_jd_analyses', 'user_id = ' || me),
        ('learning_questions', 'user_id = ' || me),
        ('mcp_connections', 'user_id = ' || me),
        ('path_buddies', '' || me || ' IN (inviter_id, invitee_id)'),
        ('path_buddy_links', 'owner_id = ' || me),
        ('placement_attempts', 'user_id = ' || me),
        ('purchases', 'user_id = ' || me),
        ('referrals', 'user_id = ' || me),
        ('revision_digests', 'user_id = ' || me),
        ('revision_plans', 'user_id = ' || me),
        ('session_credit_ledger', 'user_id = ' || me),
        ('subscriptions', 'user_id = ' || me),
        ('user_achievements', 'user_id = ' || me),
        ('user_active_days', 'user_id = ' || me),
        ('wiki_pages', 'EXISTS (SELECT 1 FROM public.wiki_spaces s WHERE s.id = space_id)'),
        ('xp_events', 'user_id = ' || me)
    LOOP
        EXECUTE format('CREATE POLICY tenant_or_own ON public.%I USING (%s OR %s)', t, in_org, also);
    END LOOP;

    FOR t, also IN VALUES
        ('assessments', 'false'),
        ('content_assignments', 'org_id IS NULL'),
        ('course_bundles', 'false'),
        ('course_faqs', 'false'),
        ('course_output_questions', 'false'),
        ('course_revision_content', 'false'),
        ('courses', 'false'),
        ('feedback', 'user_id = ' || me),
        ('lab_blocks', 'false'),
        ('lab_definitions', 'false'),
        ('lab_recipes', 'false'),
        ('lesson_videos', 'false'),
        ('org_course_pins', 'false'),
        ('org_feature_flags', 'false'),
        ('org_members', 'false'),
        ('org_settings', 'false'),
        ('paths', 'org_id IS NULL OR created_by = ' || me),
        ('question_categories', 'false'),
        ('questions', 'false'),
        ('roles', 'false'),
        ('session_credit_packs', 'false'),
        ('skill_targets', 'false'),
        ('user_feature_flags', 'false'),
        ('user_permission_overrides', 'false'),
        ('user_roles', 'false')
    LOOP
        EXECUTE format('CREATE POLICY tenant_read ON public.%I FOR SELECT USING (true)', t);
        EXECUTE format('CREATE POLICY tenant_insert ON public.%I FOR INSERT WITH CHECK (%s OR %s)', t, in_org, also);
        EXECUTE format('CREATE POLICY tenant_update ON public.%I FOR UPDATE USING (%s OR %s)', t, in_org, also);
        EXECUTE format('CREATE POLICY tenant_delete ON public.%I FOR DELETE USING (%s OR %s)', t, in_org, also);
    END LOOP;

    CREATE POLICY tenant_read ON public.jobs FOR SELECT USING (true);
    CREATE POLICY tenant_insert ON public.jobs FOR INSERT WITH CHECK (true);
    EXECUTE format('CREATE POLICY tenant_update ON public.jobs FOR UPDATE USING (%s)', in_org);
    EXECUTE format('CREATE POLICY tenant_delete ON public.jobs FOR DELETE USING (%s)', in_org);

    FOR t IN SELECT DISTINCT p.tablename FROM pg_policies p JOIN pg_class c ON c.oid = format('public.%I', p.tablename)::regclass
             WHERE p.schemaname = 'public' AND p.policyname LIKE 'tenant\_%' AND NOT c.relrowsecurity LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        IF t <> 'product_events_daily' THEN
            EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
        END IF;
    END LOOP;
END $$;

ALTER FUNCTION public.record_product_event(uuid, text, text, bigint) SECURITY DEFINER SET search_path = public, pg_temp;
