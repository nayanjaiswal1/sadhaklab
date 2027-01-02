# frontend/

## next.config.ts

### `serverActions: { bodySizeLimit: "8mb" }`

Matches the backend `MAX_BODY_BYTES` default; design-board saves carry pasted images inside the scene and exceed Next's
1 MB default.

### `turbopack.resolveAlias["monaco-vim"]`

The package's main file loads Monaco through an AMD-only path that fails the production build.

### `transpilePackages: ["postcss", ...]`

postcss (via sanitize-html) is on Next's server-external list; Turbopack then loads it through a hashed alias a running
Bun dev server cannot resolve (every lesson page 500s). Bundling it avoids the alias.

### `async redirects()`

Old URLs stay redirected because shared links and sent emails use them.

### `async rewrites()`

Mirrors Caddyfile.dev so backend routes resolve when Next is hit directly.

## proxy.ts

### `PUBLIC_EXACT_PATHS`

Deny by default. Keep entries narrow: too broad is the dangerous direction. The Go backend still enforces authorization.
`PUBLIC_PREFIXES` includes `/api/` because route handlers return JSON 401s; a redirect would break fetch callers.

### `COURSE_LEARN_PATH`

Public only if the course is `is_public`, which the path cannot show: a visitor with NO auth cookies passes and the page
does the check. Anyone holding a token cookie, even expired, takes the normal refresh flow. `PUBLIC_VIEW_ROUTES`
(lib/public-view.ts) follow the same model.

### `function syncLastPage`

Best-effort after the response; the cookie is the source of truth.

### `function appendSetCookies`

Must run after every `response.cookies.set()`: set() rebuilds Set-Cookie and drops appended headers. Losing the rotated
refresh_token this way makes reuse detection revoke the session.

### `async function refreshWithRetry`

Retries network errors, 5xx and 429 (ends in 503, never /login: 429 says nothing about the session). 401 is final. Entry
pages get one attempt because retry gaps left /login blank (QA #593). Each attempt has a timeout: an unbounded fetch
blocks navigation with nothing on screen. Client IP and user agent are forwarded so rate limits and session device are
per user.

### `const refreshing`

Shares one refresh per process; across replicas the backend's reuse grace gives the same successor.

### `const isEntryPage`

Entry pages need a live access token to redirect a signed-in user, so a refresh-token-only visit refreshes there too.

### `export async function proxy`

Fail closed: no BACKEND_URL or a failed refresh never renders a protected page. Backend unreachable returns a retryable
503, not /login, since the session is intact. The backend's cookie clearing is forwarded on reuse detection. After a
refresh, `request.cookies.set()` lets this same render see the new token. An unknown path with no session renders 404.

### `Cache-Control: private, no-cache, no-transform`

Next's default `no-store` disables the back/forward cache. `no-transform` stops Cloudflare email obfuscation rewriting
addresses in the HTML (QA #794).

## vite.config.ts

### `no-restricted-imports` off for listed files

Those files need the raw Response: session cookies (account-actions) or streamed CSV/zip downloads.
