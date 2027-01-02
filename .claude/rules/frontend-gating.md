---
paths:
  - "frontend/**/*.ts"
  - "frontend/**/*.tsx"
---

## Feature gating

Gate a feature from day 1. Two server-resolved axes: the org toggle and the user's entitlement (`lib/feature-context.tsx`).
The root layout fetches them once; never fetch feature config on the client.

- Server guard first, because the UI gate is UX, not security: `await requireAccess(FEATURES.X)` (`lib/server/features.ts`) in
  the `page.tsx` or `layout.tsx`.
- Part of a page: `<AccessGate feature={FEATURES.X}>` (`components/shared/access-gate.tsx`). `mode`: `lock` (default: blur, lock
  and CTA), `badge` (nav item the user lacks), `hide` (the user must not learn it exists; rare). Org toggle off renders nothing.
- Nav item: `feature` and `mode` on its entry in `lib/nav.ts`.
- CTA text comes only from the server's `lockedInfo`, never hardcoded.
- Never compare plans in components (`user.plan === 'pro'`) or hardcode feature strings: use `FEATURES.*` (`lib/features.ts`).

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
