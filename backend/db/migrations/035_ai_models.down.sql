DELETE FROM public.role_permissions WHERE permission_id IN (SELECT id FROM public.permissions WHERE code = 'content.own_ai_key');
DELETE FROM public.permissions WHERE code = 'content.own_ai_key';

DELETE FROM public.ai_usage_daily WHERE payer <> 'site';
DROP INDEX public.uq_ai_usage_daily;
ALTER TABLE public.ai_usage_daily DROP COLUMN payer;
CREATE UNIQUE INDEX uq_ai_usage_daily ON public.ai_usage_daily
    (day, COALESCE(org_id, '00000000-0000-0000-0000-000000000000'::uuid), model, feature);
DROP INDEX public.ai_usage_events_own_key_idx;
ALTER TABLE public.ai_usage_events DROP COLUMN payer;

DROP TABLE public.ai_task_models;
DROP TABLE public.ai_models;
DROP TABLE public.ai_providers;
