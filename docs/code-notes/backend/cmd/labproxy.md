# backend/cmd/labproxy

labproxy is a separate deploy unit kept free of the main backend's dependency graph (no Docker or Kubernetes
client, no business logic), so constants and helpers shared with `internal/labs` are duplicated on purpose.
It cannot resume a paused container: `labs.Service.MintWSToken` resumes before issuing the token, so a
still-paused session means a stale token and the client re-mints.

## host.go

### `splitPreviewHost`

Accepts exactly one label before `LABPROXY_PREVIEW_DOMAIN`: a wildcard cert (`*.suffix`) covers only one.
See `k8s/chart/mindforge/templates/gateway.yaml`.

## ide_path.go

### `ServeIDEPath`

IDE on the main origin (`/ide/{sessionID}/{port}/...`) for hosts with no wildcard DNS/TLS. Off unless
`LABPROXY_IDE_PATH_MODE`: student-controlled content would run on the app origin. Only for hosts with no preview
subdomains (dev boxes). Only the session's `ide_port` is allowed; other apps keep their isolated origin.
The VS Code web-worker extension host is disabled there: it needs its own hostname and blanks the workbench.

### `proxyIDE`

Keeps the browser's Host (openvscode derives its remote authority from it) and rewrites workbench HTML for the
path prefix; openvscode believes it is at `/`.

### `allowRewrittenInlineScripts`

openvscode pins inline scripts by CSP hash, so each rewritten script's sha256 must be added or it is blocked.

## preview.go

### `previewTarget`

Serves both HTTP and WebSocket preview requests. `wantSessionID` must equal the token's session (stops replaying
a token on another session's subdomain); the token's user must own the session (IDOR). ttyd's port is never
proxied. The IDE connection token is injected server-side, on the session's `ide_port` only.

### `shouldWrapJSONDocument`

Chrome cannot show raw JSON in a subframe (it downloads, and the sandboxed iframe blocks that), so JSON at the
document root `/` is wrapped in HTML; other paths are the app's own fetches and stay untouched. Detection is by
path because Chrome omits `Sec-Fetch-Dest` on plain-http origins.

### `proxyPreview`

Drops `X-Frame-Options` so framework defaults do not blank the App tab iframe; the preview cookie gates access.

### `stripSetCookieDomain`

Preview subdomains share a registrable domain with the app, so a previewed app could set a
`Domain=<DOMAIN>` cookie that rides to the real app. Every upstream cookie is forced host-only.

### `ServePreview`

TLS ends at the edge, so `r.TLS` is never set; `X-Forwarded-Proto` is the signal.

### `injectIDEToken`

The `tkn` query parameter is added only on WebSocket upgrades: openvscode 302s any request carrying it, so on
plain HTTP the IDE document redirects forever. A client-supplied value is overwritten.

### `adaptIDEResponse`

The `vscode-tkn` Set-Cookie is kept on purpose (the web client reads it for its WebSocket; the student can read
the token in their container anyway). It is re-issued `SameSite=None` when the preview origin is cross-site
(local dev). The token is removed from redirect `Location`.

## preview_host.go

### `previewTokenCookieName`

`__Host-` cookie, so each `p{port}-{sessionID}` origin is host-only and two previews never share one.
`*.localhost` counts as a secure context, so it also works in dev over plain HTTP.

### `ServePreviewAuth`

Without the session-match check, `pX-B.<domain>/__mf/preview-auth?t=<session-A token>` would set A's token as
B's cookie. `no-referrer` keeps the token-bearing URL out of `Referer`. The frontend renews the 5-minute cookie
through a hidden iframe at `/__mf/ok`.

## limits.go

### `originAllowed`

A request with no `Origin` is a non-browser client and passes (the token still gates it). An empty allowlist
rejects every browser origin (fail closed).

### `connLimiter`

The per-user terminal cap spans all replicas (Redis semaphore); leases of a dead replica lapse after
`connLeaseTTL`.

## main.go

### `main`

No `ReadTimeout`/`WriteTimeout`: they would cut the terminal WebSocket relay.

## proxy.go

### `wsTokenKeyPrefix`

Redis key is the prefix (must equal `labs.WSTokenKeyPrefix`) plus SHA-256 of the token, never the token.
Backend and labproxy ship together; a token minted by the other version during a rollout is refused and re-minted.

### `wsTokenType`

Must equal `labs.WSTokenType`. Checked besides the issuer so a login token can never pass as a lab token even if
issuer config collides.

### `deriveContainerCredential`, `deriveIDECredential`

Must stay byte-for-byte identical to `labs.DeriveContainerCredential` / `labs.DeriveIDECredential`; both packages
pin the same known vector in tests. The HMAC domain prefixes keep the input from coinciding with a JWT signing
input (the secret also signs auth JWTs and the student can read their credential) and keep ttyd and IDE
credentials distinct. See `docs/labs/labs.md` "Proxy <-> Container Channel Security".

### `ServeHTTP`

Refusals after the upgrade are close frames with code 4000+HTTP status (browsers cannot read a failed handshake's
status), so the client can tell retryable from terminal.

### `relaySession`

The proxy fills ttyd's `AuthToken` into the init frame; the browser must never hold the credential.

### `dialTTYD`

The `tty` subprotocol is required (ttyd otherwise never spawns the shell).

### `wsAuthProtocol`

The token travels as a subprotocol (`mf-lab, <token>`) to stay out of URLs and logs; only the marker is echoed.

### `writeHeartbeat`, `heartbeatPreview`

Activity goes to Redis and the server's lab jobs flush it to `last_active_at` each minute. Preview traffic is
debounced across replicas with SetNX; without it preview-only users were idle-paused. Failures never fail the
request.

### `tokenIsLive`, `consumeToken`

Redis token registry allows revocation and fails closed: a Redis outage rejects new connects. Terminal tokens are
single-use (GETDEL); preview tokens are reused, so they are only checked.

## redact.go

### `secretRules`

Scrubs credentials from terminal text before storage. Limit: encoded secrets and ones typed into interactive
programs are not detected.

## termhistory.go

### `termRecorder`

Recent PTY output feeds AI hint and diagnosis prompts (key prefix must equal `labs.TerminalHistoryKeyPrefix`).
`record` never blocks (a full queue drops frames), so slow Redis cannot stall the relay. `close` flushes the tail
and comes after the last `record`. A secret split across two flushes is not redacted.

## attach.go

### `attachmentCanWrite`

Read from Postgres for every input frame: a cached grant would keep working after a revoke. Error means no grant.

### `serveViewer`

A viewer never connects to the container; it relays through the learner's connection, so it sees only terminals
the learner has open. Raw ttyd frames from a viewer are ignored. The 2-second recheck covers a lost Redis message.

## share.go

### `termShare`

One per learner connection (ttyd starts a shell for each). Publishes only while a viewer's 30-second watch lease
is live.

### `browserFrame`

Reads only terminal size from learner frames, so key presses cannot reach a recording.

### `output`

Masking works per 100 ms piece, so a secret split between two pieces can pass (best effort, as
`docs/labs/labs.md` says).
