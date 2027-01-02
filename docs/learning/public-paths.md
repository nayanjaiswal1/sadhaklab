# Public paths: guest progress, community stats, AI access

A visitor can open a public path, tick items, see anonymous stats and use it over MCP without signing in. No personal
data is stored for guests.

## Where it lives

- `backend/internal/presence` (generic `(kind, ref)`; `paths/presence.go` registers `path`),
  `mcpconnect/public.go`, job `presence.rollup` (hourly).
- Frontend `/paths`, `/paths/<slug>` (guest or member chosen by session; `lib/public-view.ts`), `/paths/join/<slug>`,
  `lib/paths/guest-progress.ts`, `progress-link.ts`, `skill-template.ts`.
- Env: `PRESENCE_ID_SECRET` (required, >= 32 bytes, server refuses to start), `PUBLIC_MCP_RATE_LIMIT_MAX` (600).

## Rules

- Public = `publicPathSQL`: `is_public`, status active or completed, not deleted. Only such subjects are exposed, so
  private and org paths cannot leak. Unknown or non-public is 404.
- `POST /api/public/presence` (`OptionalAuth`, `{kind, ref, id?, percent?}`): signed in, the key is the user and client
  id/percent are ignored; guest without `id` gets a signed one (20 per IP per day); a forged id is rejected. `percent`
  above 0 upserts a guest learner row, 0 deletes it. Also `/presence/online` (150 s window) and
  `GET /api/public/presence/{kind}/{ref}`.
- Stats under 10 learners are hidden and never stored; history is hidden under the same threshold.
- Visitors are counted in per-day Redis HyperLogLogs (40 day TTL, outlasts a month). Month = union of its days, never a
  sum. UTC. A visitor is a browser or a user. MCP calls never count.
- Learner = guest with progress, or user with at least one item done; active = within 7 days. Buckets come from
  `presence.BucketOf` only.
- Rollup recounts yesterday (late pings) and that month, deletes learner rows older than 60 days, never deletes
  `presence_visitor_history`; one failing subject does not stop others. Stats are up to an hour old.
- No IP is stored against an id; item lists stay in the browser. If Redis is down, pings fail softly.

## Guest progress

- `localStorage` `mf:guest:v1:<kind>:<ref>` (set of `topic_tag`s), forgotten after a year; ping only when percent
  changes, heartbeat at most every 7 days. Blocked storage still works for the session.
- Import after login: a system list is subscribed and refs sent through `/api/progress/bulk`; a roadmap is forked and
  guest positions mapped onto the copy. `guest_id` on the bulk call deletes the guest learner row (best effort).
- Progress link: `#p=<1-based positions, ranges>&s=<start date>&n=<per day>&c=<item count>`. The fragment never reaches
  the server. It is applied only after a confirm, merges (never removes), is capped at 8 KB, and is refused if `c`
  differs from the path's count.

## MCP without sign-in

- `POST /mcp/public`: read-only, no identity. Tools `list_public_subjects`, `get_public_subject`, `get_public_stats`,
  `suggest_next(kind, ref, completed[])` (positions, max 1000).
- Own rate-limit bucket ahead of `/mcp` (AI vendor IPs are shared). Body max 32 KB, results cached 5 min. Path text is
  user-authored and reaches a model: return plain fields, cap lengths, strip markup.

## Skill export

The public page builds `SKILL.md` in the browser (no endpoint, no tokens). It uses connected mode (`/mcp`) when signed
in, else guest mode. Tool names are written `name(...)`; `TestSkillTemplateToolsExist` checks each exists.
MindForge never sends mail to a guest-typed address (spam relay, needs verification and unsubscribe).

## Limits and open problems

- A botnet can inflate counts; add a captcha only if data shows abuse.
- Open: whether an EU consent banner is required for the stored anonymous id.

## Not built

Admin/owner endpoint for visitor history beyond the public stats (last 30 days, 12 months).
