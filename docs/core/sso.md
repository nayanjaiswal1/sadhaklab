# Single sign-on

An organization lets people of its verified email domain sign in through its own identity provider (OpenID Connect or SAML 2.0).

## Where it lives

- `backend/internal/auth/sso.go`: OpenID Connect, account rules, the "SSO required" check. `sso_saml.go`: SAML.
- `backend/internal/orgs/sso.go`: provider settings (`admin.manage_security`). `orgs/changerequest.go`: turning SSO on.
- `org_auth_config` holds the settings; `social_accounts.provider = 'sso:<org id>'` links a person.

## Flow

1. The organization verifies its domain, saves the provider under Organization > Authentication and turns SSO on. Turning it on is a
   change request that platform staff approve.
2. `GET /api/auth/sso/{slug}/login` saves a one-time state for 10 minutes, sets a browser cookie and redirects to the provider.
   OpenID returns to `/callback` (PKCE and nonce), SAML posts to `/acs`.
3. The callback uses up the state, checks the token or the signed assertion, then finds or creates the person.
4. The browser finishes at `/auth/callback` and must present the cookie from step 2. A sign-in started in one browser cannot be
   finished in another.

## Rules

- OpenID: the provider must say the email is verified: `email_verified`, or `xms_edov` from Microsoft Entra ID, which has to be added
  there as an optional claim.
- The email's domain must be verified for that organization.
- A SAML assertion is accepted once; SHA-1 signatures and unknown conditions are refused.
- New people join that organization only, if a seat is free. Role rules give learner, mentor or instructor, never admin. They apply
  on joining; later sign-ins do not change roles.
- An existing account is linked when it is already an active member, or is active in no organization except the default one.
  Refused: suspended and removed members, members of another organization only, and platform staff.
- Linking an account whose email was never verified removes its password and ends its sessions, so whoever registered the address
  first cannot keep access.
- "Require single sign-on" refuses password, passkey and social sign-in for the verified domains. It can be turned on only after
  one SSO sign-in worked, so nobody is locked out. Open sessions stay open.
- The user sees a general error. The reason for a refusal is only in the server log. `auth_events` records `sso_login`,
  `sso_jit_create`, `sso_link` and `sso_reject`.
