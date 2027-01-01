CREATE TABLE public.ai_providers (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id uuid REFERENCES public.users(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('gemini', 'anthropic', 'openrouter')),
    name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
    api_key_enc bytea NOT NULL,
    key_last4 text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CHECK (num_nonnulls(org_id, user_id) <= 1),
    UNIQUE NULLS NOT DISTINCT (org_id, user_id, name)
);
CREATE INDEX ai_providers_user_idx ON public.ai_providers (user_id) WHERE user_id IS NOT NULL;

CREATE TABLE public.ai_models (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    provider_id uuid NOT NULL REFERENCES public.ai_providers(id) ON DELETE CASCADE,
    model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 120),
    input_usd_per_mtok double precision NOT NULL CHECK (input_usd_per_mtok >= 0),
    output_usd_per_mtok double precision NOT NULL CHECK (output_usd_per_mtok >= 0),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE (provider_id, model)
);

CREATE TABLE public.ai_task_models (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id uuid REFERENCES public.users(id) ON DELETE CASCADE,
    task text NOT NULL,
    model_id uuid NOT NULL REFERENCES public.ai_models(id) ON DELETE CASCADE,
    backup_model_id uuid REFERENCES public.ai_models(id) ON DELETE SET NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CHECK (num_nonnulls(org_id, user_id) <= 1),
    CHECK (backup_model_id IS DISTINCT FROM model_id),
    UNIQUE NULLS NOT DISTINCT (org_id, user_id, task)
);
CREATE INDEX ai_task_models_model_idx ON public.ai_task_models (model_id);
CREATE INDEX ai_task_models_backup_idx ON public.ai_task_models (backup_model_id) WHERE backup_model_id IS NOT NULL;
CREATE INDEX ai_task_models_user_idx ON public.ai_task_models (user_id) WHERE user_id IS NOT NULL;

ALTER TABLE public.ai_usage_events
    ADD COLUMN payer text DEFAULT 'site' NOT NULL CHECK (payer IN ('site', 'org', 'user'));
CREATE INDEX ai_usage_events_own_key_idx ON public.ai_usage_events (user_id, created_at) WHERE payer = 'user';

ALTER TABLE public.ai_usage_daily
    ADD COLUMN payer text DEFAULT 'site' NOT NULL CHECK (payer IN ('site', 'org', 'user'));
DROP INDEX public.uq_ai_usage_daily;
CREATE UNIQUE INDEX uq_ai_usage_daily ON public.ai_usage_daily
    (day, COALESCE(org_id, '00000000-0000-0000-0000-000000000000'::uuid), model, feature, payer);

INSERT INTO public.permissions (code, name, description, module) VALUES
    ('content.own_ai_key', 'Use Own AI Key',
     'Add a personal AI key in Settings, used and paid for by that person instead of the organisation', 'content')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r CROSS JOIN public.permissions p
WHERE r.is_system AND r.name = 'tenant_admin' AND p.code = 'content.own_ai_key'
ON CONFLICT DO NOTHING;
