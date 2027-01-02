# Auth

Sign-in, sessions, tokens, passkeys, two-factor login, account security and privacy rights. Organization sign-in is in
[sso.md](sso.md), permissions in [rbac.md](rbac.md), several accounts in one browser in
[multi-account.md](multi-account.md).

## Where it lives

- Backend: `internal/auth` (handlers), `internal/session` (the only writer of revocations), `internal/middleware/auth.go`,
  `internal/authevents`, `internal/privacy`; routes in `internal/api/router.go`. Shared primitives come from kit
  (`authtoken`, `totp`, `pwpolicy`, `captcha`, `ratelimit`).
- Frontend: `frontend/proxy.ts`, `frontend/lib/server/{auth-fetch,set-cookie,mfa-challenge,captcha}.ts`,
  `frontend/app/auth/callback/route.ts`.
- Env: `JWT_SECRET`, `COOKIE_SECRET`, `ENCRYPTION_KEY`, `ACCESS_TOKEN_TTL` (15m), `REFRESH_TOKEN_TTL` (720h),
  `REFRESH_REUSE_GRACE` (30s), `EMAIL_VERIFICATION_TTL` (24h), `PASSWORD_RESET_TTL` (30m), `SIGNUP_MODE`,
  `TURNSTILE_*`, `CAPTCHA_*`. Meanings are in [ENV_VARS.md](../../ENV_VARS.md).

## Rules

### Secrets

- `JWT_SECRET`, `LAB_TOKEN_SECRET`, `COOKIE_SECRET`, `ENCRYPTION_KEY`, `PRESENCE_ID_SECRET` and
  `DIGEST_UNSUBSCRIBE_SECRET` must be set, at least 32 bytes and not start with `change_me`; otherwise the process exits.
  `LAB_TOKEN_SECRET` must differ from `JWT_SECRET`, so labproxy cannot forge logins.
- Access tokens are HS256 and the parser accepts only that method. To rotate, move the old value to
  `JWT_SECRET_PREVIOUS` (used only when the signature is invalid) or `ENCRYPTION_KEY_PREVIOUS`.

### Sign-in

- Order for a password: failure backoff, user lookup, bcrypt, account status, email verified, SSO gate, MFA gate, new
  session. Status and verification are checked after the password so they reveal nothing to someone who does not have it.
- An unverified email cannot sign in (403). A suspended or deactivated account cannot either (403).
- bcrypt cost is 12. An unknown user, an account without a password, a duplicate registration and a forgotten-password
  request for an unknown email still run or mimic the normal work, so timing and text do not show who has an account.
- Registering an existing email returns the same 201 and emails the owner of that address.
- A database error during sign-in is 503, never 401: a failed lookup is not a wrong password.
- New passwords go through `pwpolicy.Validate` on register, reset and change.
- If the email domain is a verified domain of an active organization with SSO enabled and required, every other sign-in
  method answers 403 `sso_required`.
- Every route that can create an account calls `CanCreateAccount`, because sign-up can be closed (`SIGNUP_MODE`, the
  platform setting, an allowlist, or only people with a pending invite).
- Registration needs the 18+ declaration, writes `legal_acceptances` for the current `LegalVersion`, and puts the user in
  `DEFAULT_ORG_ID` as learner.

### Brute force and bots

- Every `/api/auth/*` route is limited per IP and path (`AUTH_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_WINDOW`).
  Register, forgot, resend, verify-code and change-password are also limited per account.
  `/api/auth/refresh` uses the larger `PUBLIC_RATE_LIMIT_*` budget, because one classroom address calls it in bursts.
- Failed logins are counted per email and IP; the lock doubles up to 24h. A per-email delay (at most 3s) slows
  attempts from many IPs. The email alone never locks, so an attacker cannot lock someone else out.
- CAPTCHA (Cloudflare Turnstile) guards register, login, forgot-password and public access requests. Outside development
  the real keys are required; test keys, and `CAPTCHA_DISABLED=true` in production, stop startup.
  `CAPTCHA_BYPASS_SECRET` is for the frontend server only. If Cloudflare cannot be reached the request gets 503.

### Email links and codes

- `auth_tokens` holds every one-time token, hashed, with a `purpose`.
- A verification code lives 30 minutes and allows 5 attempts. The attempt is used up before the comparison, so parallel
  guesses cannot get extra tries. A new code replaces the old one, and every failure has the same text.
- A reset or a password change, in one transaction: consumes all open reset tokens (reset only), bumps
  `session_version`, revokes all refresh tokens and all MCP connections. Password change then signs the caller in again.

### Cookies and CSRF

- `access_token`, `refresh_token` and `device_id` are httpOnly, `SameSite=Lax`, `Path=/`, and Secure when `ENV` is not
  `development`.
- `csrf_token` is readable by scripts on purpose: the client copies it into `X-CSRF-Token`, which unsafe methods require.
- Auth requests from the Next.js server must go through `authFetchWithCookies`, and responses through
  `forwardSetCookies`; otherwise the browser never receives the rotated cookies.
- In `proxy.ts` append the backend's `Set-Cookie` headers after the last `response.cookies.set()`, which rewrites that
  header. The proxy is for navigation only, not a security boundary: Go enforces everything.

### Tokens and sessions

- Refresh tokens rotate. Revoking the old one and inserting the next is one statement.
- The next token is `HMAC(COOKIE_SECRET, parent)`, so tabs that refresh together get the same successor. Inside
  `REFRESH_REUSE_GRACE` a replayed token gets the live successor; if none is live it is refused without revoking
  anything. After the window, reuse is treated as theft and the whole family is revoked.
- `internal/session/revoke.go` is the only place that revokes. It locks the user row and repeats the update until no live
  token is left, because under READ COMMITTED a rotation running at the same time could add one.
- `CheckSession` runs on every request: token blocklist, `session_version` and session family, in one Redis round trip
  with 30s caches and Postgres as fallback. The blocklist check fails closed.
- Bump `session_version` on every role, status or security change, in the same transaction.
- Logout revokes the family and blocks the current token, and answers 503 if it cannot do so. Logout-all also removes
  device links and MCP connections.
- Session limit: `users.max_sessions`, else the plan's `login_sessions` quota, else 2 (1 to 100). A new sign-in ends the
  oldest sessions, records `session_evicted` and sends one email. Sign-in is never blocked by the limit.
- `X-Account-Id` that does not match the token gives 409, so a stale tab cannot act for another account.
- The `view_as` cookie is read-only: unsafe methods get 403, except the call that ends it.

### Route order

`RequireAuth` -> `RequireActiveOrg` -> `RequireOrgSecurity` (organization policy: MFA, session age, IP allowlist) ->
`RequireCSRF` -> `RateLimitUser`. Keep this order, and mount new signed-in routes inside that group.

### OAuth (Google, GitHub, LinkedIn)

- A provider without a client id answers 404.
- State and nonce cookies live 5 minutes, one state cookie per provider, compared in constant time.
- Link to an existing account only by an email the provider says is verified (GitHub: the primary verified address).
  Linking to an account whose email was never verified first runs `reclaimUnverified`, so somebody who registered a
  victim's address earlier loses access.
- The callback sets no session. It redirects with a one-time exchange token (2 minutes) that works only together with the
  browser's nonce, and sends `Referrer-Policy: no-referrer`. The exchange checks account status and MFA.
- `?add=1` sends `prompt=select_account`, otherwise the provider silently picks the same user.
- A provider account without an email gets a `.invalid` address.

### Passkeys

- Sign-in is always without a username, with user verification required, so no MFA step follows.
- Registering one needs step-up. The challenge lives 5 minutes in Redis and is read with GETDEL, so it works once.
- RP id and origin come from `FRONTEND_URL`: changing the host makes existing passkeys unusable.
- A clone warning is recorded and emailed but does not block.
- Deleting the last sign-in method gives 409.

### Two-factor login (TOTP)

- Required for platform staff, for anyone with `admin.manage_org` or `admin.manage_roles`, and where the organization's
  policy enforces it. They must enrol at sign-in and cannot switch it off.
- The challenge lives 5 minutes and ends after 3 wrong codes. Limits per user: 5 tries in 5 minutes, and `MFA_FAIL_MAX`
  (10) failures in 24h. **These checks fail closed if Redis is down.**
- A code cannot be used twice (`last_step` moves forward atomically). The TOTP secret is encrypted; recovery codes are
  hashed, work once, and cannot be used to create new recovery codes.

### Step-up (`VerifyStepUp`)

Sensitive actions (adding a passkey, MFA setup, data export, account deletion) ask for a proof that depends on the account.
`GET /api/auth/step-up` tells the page which one; `components/settings/step-up-dialog.tsx` asks for it.

| Account has | Proof |
|---|---|
| password and/or MFA | the password if there is one, plus a code if MFA is on |
| neither, verified email | a 6-digit code from `POST /api/auth/step-up/code`: 15 minutes, 5 attempts, works once |
| neither, no usable email | the session must have started less than 10 minutes ago, so sign out and in again |

They share the MFA limits. A refusal is 403; `step_up_code_required` and `step_up_sign_in_required` are the codes a client
can act on.

### Security events (`auth_events`)

- Append-only through a database trigger. Only `retention.purge` may delete, by setting `mindforge.purge_auth_events`.
- Stores a shortened IP (first three octets, or IPv6 /48) and a hash of the user agent. `user_id` has no foreign key, so
  the trail survives account erasure.
- Record an event for every new way to sign in, link, or lose a session, and add its label to the audit tab.

### Privacy (DPDP)

- AI processing of a user's own content is off until the user agrees. Code that sends such content to a model must call
  `RequireAIConsent`.
- A nominee needs all three fields or none.
- Export covers the curated queries plus every table whose single-column foreign key to `users` cascades. Add a table to
  `exportSkippedTables` only with a reason.
- Erasure (`AnonymizeAndDeletePII`) is one transaction: ends subscriptions, deletes all cascading rows, deletes stored
  files, anonymizes the `users` row, revokes sessions. If file deletion fails everything rolls back, and it is safe to
  retry.
- A new table with a foreign key to `users` is erased by default. To keep it, add it to `retainedUserTables` with the
  reason.
- After restoring a backup run `ReErase`, or erased people come back ([backup-dr.md](../ops/backup-dr.md)).

### Organization domains

Ownership is proved with the TXT record `_mindforge-verification.<domain>`. Public email domains are refused, and a
domain can be verified by only one organization.

## Limits and open problems

- If the Redis write after a revocation fails, a cached session can stay valid for up to 30s.
- `org_auth_config.allow_password`, `allow_google`, `allow_github`, `allow_microsoft` and `allow_magic_link` are stored
  but nothing reads them. Only SSO enforcement limits sign-in methods.
- `auto_join_enabled` on a domain is stored but no join path reads it.

## Not built

Magic-link login, Microsoft sign-in, and impossible-travel alerts.
