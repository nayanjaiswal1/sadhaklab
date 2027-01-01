UPDATE public.pricing_tiers
SET features = replace(features::text, 'Public practice tests, no account needed to try them', 'Public practice tests — no account needed to try them')::jsonb
WHERE id = 'individual_free';
