DELETE FROM public.auth_tokens WHERE purpose = 'step_up';
ALTER TABLE public.auth_tokens DROP CONSTRAINT auth_tokens_purpose_check;
ALTER TABLE public.auth_tokens ADD CONSTRAINT auth_tokens_purpose_check CHECK (purpose = ANY (ARRAY['email_verify', 'password_reset', 'oauth_exchange', 'calendar_feed', 'mcp_auth_code', 'mcp_access_token', 'gitlab_oauth_state', 'calendar_invite', 'sso_state', 'saml_assertion', 'meeting_oauth_state']));
