# frontend/components/auth

## login-form.tsx

### `signingUp`
`age_required`: a first-time provider login lacked the 18+ declaration. Show the checkbox with Terms/Privacy
links; the backend records both as accepted when it creates the account.

### email input
`autoComplete="email webauthn"` is required by `passkey-autofill.tsx`.

## passkey-autofill.tsx

### errors
`SecurityError` (wrong passkey domain) and `NotSupportedError` stay quiet: the user did not ask for this
sign-in, and an on-screen message once covered the Sign in button.

## social-login-buttons.tsx

### `ageDeclared`
`false` locks providers, `true` lets the backend create an account, omitted signs into existing accounts only.

### provider hrefs
Same-origin `/api/...` through the Next rewrite: a cross-site link drops the SameSite=Lax cookie. An empty
`NEXT_PUBLIC_API_URL` is valid; the `NEXT_PUBLIC_*_OAUTH_ENABLED` flags mirror backend credentials.

### locked links
`<a>` ignores `disabled`: use `pointer-events-none`, `aria-disabled` and a click guard.

## turnstile-widget.tsx

### `TurnstileWidget`
Explicit rendering: implicit mode only scans at script load, so client navigation gets no widget.

### `takeCaptchaToken`
Tokens are single-use: reset after every submit, including failed ones.
