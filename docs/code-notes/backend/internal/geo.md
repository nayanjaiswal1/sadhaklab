# backend/internal/geo

## geo.go

### `const iso3166Alpha2`

Officially assigned ISO 3166-1 alpha-2 codes only. User-assigned codes such as `XK` (Kosovo, which Cloudflare
sends) cannot be put in a rule; such a request misses any allow list and matches no block list.

### `func Middleware`

Must run in the router before `TrustedClientIPHeader` and `RealIP`, which rewrite `RemoteAddr`; the trust
check needs the real peer. The header is ignored from any other peer, so a direct client cannot pick its
country. `XX` (Cloudflare unknown) and `T1` (Tor) count as unknown.
