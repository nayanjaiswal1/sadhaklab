# frontend/components/shared
## access-gate.tsx
### `AccessGate`
Org feature toggle off renders nothing; not entitled applies `mode`. CTA text comes from server `lockedInfo`; never
hardcode a plan name.
### blurred lock content
`inert` keeps blurred controls out of the tab order and accessibility tree.
## app-motion-config.tsx
framer-motion equivalent of the CSS reduced-motion rules (CSS never covered JS `animate`); watches `<html data-motion>`
live.
## brand-mark.tsx
### `LANGUAGE_BADGES_IMAGE`
An SVG data-URI `<image>`, not `<text>`, so "JS PY GO RS" stays out of page text, find-in-page and screen readers.
### `FlameGlyph`
Keep the shapes in sync with public/logo-mark.svg and the app icons.
## error-panel.tsx
The Error ID is Next's digest; `reportClientError` logs it via /api/client-errors so support can match it (#295).
`?error-ref=` is checked against the same character set the backend accepts.
`reset()` alone re-renders the cached failed payload, so refresh refetches the segment first.
## notification-bell.tsx
### `sharedUnreadCount`, `inFlightPoll`
Module-level ref-counted single poll (60s, visible tab only), because the bell is mounted more than once. The server
never writes the variable: it would be shared between users. Polling instead of SSE/WebSocket is deliberate.
## nav-hub-grid.tsx
### `CATALOGUES`
LucideIcon components cannot cross server-to-client props, so the catalogue is looked up by string key.
## mfa-enrollment.tsx
The QR is rendered in the browser so the secret never leaves the page. Server actions are injected so sign-in (challenge
cookie) and Settings (session) each supply their own auth.
## razorpay-checkout.tsx
Checkout.js is a script tag (no npm package). Its success handler only calls `onSuccess`; access is granted only by the
webhook-confirmed purchase status, never by the client.
## status-badge.tsx
### `StatusBadge`
The one status word to colour/label map; add new statuses here, not per page.
## tiptap-extensions.ts
### `buildDocumentExtensions`
The feature set shared by every TipTap editor.
## user-link.tsx
Gated like /users/[id]: viewers without permission get plain text, since the link would 404.
## viewer-switch.tsx
### `anonymous`
Must do its own access check (public item, or redirect to /login).
## whats-new-dialog.tsx
Module-level shared fetch (the trigger is mounted twice). The unseen dot is derived from localStorage only after load,
so the render is client-only by then.
## back-guard.tsx
Root-layout guard: going back past the first entry of an externally started visit pushes home instead of leaving.
## list-search.tsx
### `ListSearch`
Writes the URL param, drops `page`; `refresh={false}` when the list is fully loaded and filtered client-side.
## detail-skeleton.tsx
A detail page needs its own `loading.tsx` or it shows the list skeleton above it and jumps. Inside a `layout.tsx` that
draws the frame use `SectionSkeleton`: repeating `.page-container` or the title indents twice and jumps.
## crumb-name.tsx
### `CrumbName`
Supplies the real name behind an id/slug to the breadcrumb through a meta tag that `useBreadcrumbTrail` reads.
## local-time.tsx, relative-time.tsx
Use these instead of local date formatters or `Date.now()` in render, to avoid hydration mismatches.
## filter-pills.tsx
URL filters are links with `aria-current`, not `role="tab"`.
