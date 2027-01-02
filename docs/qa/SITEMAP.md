# Sitemap: access behaviour seen on sadhaklab.in

Route access facts from a signed-out, staff and learner crawl (12 December 2026). The route list itself is
`docs/index/` and `frontend/app`; this keeps what tests rely on. Companion: [FLOWS.md](FLOWS.md).

## Rules
- Public (no sign-in): `/`, `/org`, `/demo/tour`, `/contact`, `/register`, `/login`, `/forgot-password`, `/courses`,
  lesson reader for public courses, `/legal/*`, `/u/<handle>` (only when the profile is public), `/robots.txt`, `/sitemap.xml`.
- A signed-out request for a protected or unknown route goes to `/login?next=...`; signed in, an unknown route is the 404 page.
- `/platform/*` is platform staff only; others are redirected to `/dashboard`.
- `robots.txt` disallows `/api/`, `/auth/`, `/oauth/`, `/mcp`.
- `/courses/browse` redirects to `/courses`.
- A question page (`/learning/questions/<id>`) of another learner must 404.
- Path slugs used by tests: `blind-75`, `grind-169`, `leetcode-150-roadmap`, `neetcode-150`, `striver-a2z`.
