---
paths:
  - "frontend/app/**"
  - "frontend/lib/**"
  - "frontend/components/**/*.tsx"
---

## Data and mutations

- Fetch in Server Components and pass props. Loading and errors: `<Suspense>`, `error.tsx` and a hand-authored `<Skeleton>` in
  `loading.tsx`; no `isLoading` booleans or spinners.
- Mutations: server actions only, named `<verb><Noun>Action`, errors returned (not thrown), consumed by `useActionState`.

Server calls go through `lib/server/api.ts`, never raw `fetch()` with manual auth headers:

- `apiGet`, `apiGetPage`, `apiPost` throw to `error.tsx`. `apiGetPublic` is for signed-out pages (Data Cache, no cookies).
- `apiAction(method, path, payload?, extraHeaders?)` returns `ActionResult<T>` and never throws. One-off headers
  (`Idempotency-Key`) go in `extraHeaders`, not in new parameters. Signed-out variant: `apiActionPublic`. Files: `apiUpload`.
- Client components: `apiFetch<T>()` from `lib/client/api.ts` (returns `null` on any failure); never redeclare it.
- Never build a `Cookie` header by hand. Only session bootstrap and refresh do (`proxy.ts`, `app/org-select/actions.ts`,
  `app/actions/logout-action.ts`, `lib/server/api.ts`). No lint rule checks this.
- Never `export type { ActionResult }` from a `"use server"` file: the type erases, the server reference goes missing and the
  page crashes. Import it from `@/lib/server/api`.
