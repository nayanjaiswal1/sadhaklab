# backend/internal/auth

## accounts.go

### `const MaxDeviceAccounts, deviceCookieTTL`
Account switcher: `device_accounts` links the opaque `device_id` cookie to each signed-in user by refresh-token
family, so switching mints a token inside that family and no credential is stored or sent to the browser.
Links dropped past the cap stay valid sessions. The TTL is the longest cookie lifetime browsers honour.

### `func (Handler) linkAccountToDevice`
Runs on every sign-in and must never fail it: the worst case is an account missing from the chooser.

### `func (Handler) HandleDeviceAccounts`
Signed-out chooser on /login. The device cookie identifies a browser and grants no access.

### `func (Handler) rotateIntoFamily`
One statement that inserts only from the row it retired; a separate read then insert would revive a family
revoked in between. If it waited on another rotation it matches nothing, so it retries once.

### `func (Handler) HandleAccountSwitch`
The replaced token is marked rotated so a stale replay is rejected, not treated as theft. The previous account's
family is left alone so switching back works.

### `func (Handler) HandleAccountsSignOutAll`
Revokes users in sorted order: each revoke locks the user row, and a fixed order cannot deadlock.

## email.go

### `func SendVerification`, `func SendPasswordReset`, `func SendCalendarInvite`
Never log tokens or codes (logs get pasted into tickets). Local dev logs instead of sending unless the recipient is
in DevEmailAllowlist. Calendar invite tokens travel only by email so the inviter cannot redeem them.

### `func PasskeyCloneAlertMessage`
A signature-counter regression is a signal, not proof: the login proceeds and the user is only told.

## handler.go

### `const emailSendHandler, emailPriorityHigh, emailType*`
Literal copies of `handlers.HandlerEmailSend` and `jobs.PriorityHigh` (importing those packages would cycle).
Keep in sync, including the emailType constants in `jobs/handlers`.

### `const MaxEmailLen, minPasswordLen, MaxPasswordLen`
Checked before any DB or bcrypt work (bcrypt ignores bytes past 72). Mirrored in `frontend/lib/validation/auth.ts`.

### `const dummyBcryptHash`
Equalizes response time when there is no real hash. It must parse, and its cost (12) must match
`GenerateFromPassword`.

### `const LegalVersion`
Lives here and `internal/legal` reads it, to avoid an auth<->legal import cycle.

### `func (Handler) enqueueAuthEmail`
Auth mail goes through the `email.send` queue for retry and dead-letter, never inline. The idempotency key comes
from the token hash, so a double submit queues once.

### `func (Handler) limitByAccount`
Per-account limit on top of the per-IP one: the Next.js server fronts many users from one address, and an attacker
on one account must still stand out. The key is hashed so Redis holds no plaintext email.

### `const maxLoginBackoff, emailFailWindow, emailDelayFactor`
Login locks are keyed (email, client IP), so an attacker cannot lock out the victim. The cross-IP per-email counter
only adds delay. Redis down: the limiter falls back to a per-replica in-process window, it does not switch off.

### `func accountLockedMessage`
Deliberately does not say suspended vs deactivated.

### `func (Handler) HandleRegister`
- Anti-enumeration, in every environment: an existing email gets the same response as a new one and the owner
  gets a notice mail (hour-bucketed key, so no mail bombing). The same bcrypt cost is paid.
- The signup-closed check runs before the duplicate check; the breach lookup runs after the format checks and the
  rate limit so it cannot be used to drive third-party traffic.
- The verification token is never in the response (it would allow takeover by registering someone else's address),
  and its email job is queued in the register transaction.

### `func (Handler) HandleLogin`
A DB fault is not counted as a wrong password. Account lock status is revealed only after the password matched.

### `const refreshReplayChain`, `func successorChain`
A multi-tab loser looks for a live successor up to 4 rotations ahead: the winner may rotate again before the
loser lands. With a chain of one, phones rendered signed out until reload (QA #816).

### `func classifyReplay`
rotated outside the grace window = theft, revoke the family; inside it with a live successor = answer with that
same successor; inside it without one = reject without revoking; revoked but never rotated = session ended.

### `func (Handler) HandleRefresh`
- Claim and rotate in one statement. SELECT then UPDATE let two concurrent refreshes both rotate, and the loser's
  next use tripped theft detection. The Next.js proxy fires refresh on parallel navigations and prefetches, so
  this is normal traffic.
- One CTE round trip: this runs on every navigation with an expired access token.
- A benign replay must not clear cookies (the browser may already hold the live successor).
- A locked account must not extend its session.

### `func (Handler) HandleLogout`
On revoke failure cookies stay so the client can retry; clearing them would orphan a live refresh token.

### `func revokeAllSessions`
Refresh-token revoke and `session_version` bump share one transaction.

### `func (Handler) HandleForgotPassword`
Account-scoped limit, a fixed bcrypt cost on every path (timing), and older reset tokens are superseded.

### `func (Handler) HandleResetPassword`
- A reset must not reactivate a locked account or bypass the registration password policy.
- It sets `email_verified` (the link proves mailbox control; otherwise users who reset before verifying are stuck).
- The first lookup is only for checks and bcrypt; the token is redeemed inside the transaction with
  `consumeAuthToken` before the password is written (#433). A policy rejection leaves the token usable.
- Every outstanding reset token, refresh token and MCP connection dies with the old password.

### `func (Handler) mintSession`
The one session tail for password, passkey, social and MFA sign-in; do not copy it into a new path.

### `func SetAccessCookie`
Also used by `internal/orgs` on org switch. Every access cookie goes through it so cookie and JWT TTLs match.

### `func setCSRFCookie`
Lives for the refresh TTL, not the access TTL: /api/auth/refresh requires CSRF exactly when the access token has
expired.

### `func (Handler) HandleCSRFToken`
Reuses the cookie only when its signature is valid, never echoing an injected value.

## jwt.go

### `type Claims`
`SessionID` is the refresh family, so revoking the session ends the token. `ViewAs` is set in memory by
RequireAuth (read-only "view as user") and never minted into a token.

## mfa.go

### `func (Handler) mfaGate`
Gates password and social sign-in when MFA is on, the account is privileged, or the active org requires MFA.
Passkeys are exempt for everyone: finish requires user verification, so it is already two factors.

### `func (Handler) isPrivileged`
Queries `effective_permissions` directly (not `acting_permissions`); auth cannot import authz.

### `func (Handler) activeOrgRequiresMFA`
Only the org being signed into; other orgs enforce on switch (`orgs.handleSwitch`).

### `func (Handler) failChallenge`
A challenge dies after `mfaChallengeFailMax` wrong codes, on top of the 24h per-account ceiling, so a stolen first
factor cannot brute-force codes. Outstanding challenges of a locked account are dead.

### `func (Handler) regenerateRecoveryCodes`
Accepts a TOTP code only: a leaked recovery code must not mint its replacements.

### `func (Handler) verifySecondFactor`
The TOTP step update is guarded on `last_step` so two concurrent requests cannot both spend one code.

## mfa_db_test.go

### `func newMFAHandler`
Needs real Redis: the lockout counter fails closed when Redis is unreachable.

## provision.go

### `func CanCreateAccount`
A pending org or group invite admits an email even with sign-ups closed, so closing them never breaks invites.

## revoke_race_db_test.go

### `func TestRevokeDuringRefresh`
Invariant: no revoke path (account switch included) may leave the successor of an in-flight refresh alive.
`runWhileBlocked` pins the interleaving with row locks.

## session_limit.go

### `const LoginSessionsQuotaKey`
Limit = `users.max_sessions`, else the plan's `plan_limits` row, else the default. Constants live here because
entitlements imports auth. `MaxLoginSessions` matches the `users_max_sessions_check` constraint.

### `func (Handler) createSessionFamily`
- The user row lock serialises concurrent sign-ins. `NO KEY UPDATE` does not block inserts that only reference
  the user.
- The limit is read after the lock, and in-flight refreshes are waited out before choosing what to evict.

### `func (Handler) warnSessionsEvicted`
Best effort (the sign-in already committed); the family id keys the email so one sign-in warns once.

## social.go

### `func getOIDCUser`
Passes `email_verified` through as is: linking to an existing account depends on it.

### `func (Handler) HandleOAuthRedirect`
A provider with no client ID answers 404 before setting cookies. The provider's account chooser is forced when
adding an account, or it silently re-picks the signed-in one.

### `func oauthStateCookie`
Per provider: one shared cookie let a Google state satisfy the GitHub callback.

### `const oauthNonceCookie`
Binds the exchange token to the browser that started the flow (login CSRF). The Next.js /auth/callback route
reads it, forwards it on exchange and clears it, so it must survive the redirect.

### `func (Handler) HandleOAuthCallback`
The redirect carries the one-time token in the query, so Referer is suppressed.

### `func (Handler) HandleSocialExchange`
The token is claimed in the same statement that checks it, before the nonce compare, so any reuse fails.

### `func getGitHubUser`
Always resolve the email through /user/emails (explicit `verified`); ignore the public profile email.

### `func (Handler) findOrCreateSocialUser`
- Linking by email needs the provider's AND the local row's verification. An unverified local row is reclaimed
  (password cleared, sessions revoked, marked verified), else an attacker could pre-register a victim's address
  and keep a working password.
- With sign-ups closed, allowlist or invite counts only for a provider-verified email; 18+ must be declared before
  any account row is written.

### `func (Handler) backfillAvatarFromProvider`
Only fills an empty avatar; a user's own avatar is never overwritten.

## stepup.go

### `type StepUp`
Re-check before sensitive self-service. Failures share the MFA rate limit and answer 403 so the frontend does not treat
them as a dead session. The table of proofs is in `docs/core/auth.md`.

### `func (Handler) requireRecentSignIn`
For accounts with no password, MFA or usable address (providers that hide the email get a `@noreply.invalid` one). The
age is that of the refresh-token family, so refreshing does not make a session look new.

### `func (Handler) redeemStepUpCode`
Checking and consuming are separate statements; the consume decides, so two parallel requests cannot use one code twice.

## verification.go

### `func QueueVerificationEmail`
Pass a transaction so supersede, new row and job commit together. Token and code are never returned.

## verifycode.go

### `const verifyCodeDigits, verifyCodeTTL, maxVerifyCodeAttempts`
Link and 6-digit code share one `auth_tokens` row, so either consumes both. The code is low entropy: short TTL,
capped attempts per row, per-account rate limit. One live row per user makes the row cap a per-account cap.

### `func verifyCodeHash`
Bound to the row's token hash; no plaintext code is stored.

### `func consumeAuthToken`
The only way single-use `auth_tokens` (`password_reset`, `email_verify`, `oauth_exchange`) are redeemed: one
conditional UPDATE, no TOCTOU. Callers never say whether a token was used or expired.

### `func checkVerifyCode`
Every failure looks the same (no enumeration). Pass the pool, not a transaction: the attempt burn must commit even
on a wrong guess. The increment is the guard, so parallel guesses each spend one.

## webauthn.go

### `type webAuthnUser`
The user handle is the raw 16-byte UUID; it must round-trip through authenticator storage.

### `func (Handler) saveWebAuthnSession`
Ceremony SessionData is kept server-side and consumed once; never trust it from the client.

### `func (Handler) HandleWebAuthnCredentialDelete`
Refused when it is the account's last sign-in method.

### `func (Handler) HandleWebAuthnLoginBegin`
Ignores any request email: `allowCredentials` would reveal whether an account exists and has a passkey.

### `func (Handler) HandleWebAuthnLoginFinish`
Refuse an assertion without user verification (that is what exempts passkeys from MFA). Clone warnings alert but
do not block (synced authenticators report false regressions). The lock check runs only after the assertion
verified, so it cannot probe account state.
