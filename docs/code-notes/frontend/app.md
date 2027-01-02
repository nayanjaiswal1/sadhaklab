# frontend/app

## layout.tsx

### `weight: ['400', '500', '600', '700']`

Only weights in use; each extra is another font download. Gochi Hand is `preload: false`: only Focus Wall uses it.

### `export const viewport`

`viewport-fit=cover` is required for `env(safe-area-inset-*)`; without it the safe-area classes are zero.

### `const THEME_INIT_SCRIPT`

Needs the CSP nonce (no 'unsafe-inline'), else silently blocked and the page flashes light. Runs in <head> because
next-themes' script runs after the skeleton. Same storage key and class as `<ThemeProvider>`.

### `export default async function RootLayout`

Keep it free of backend reads so the skeleton flushes on the first byte; per-user reads live in `AppProviders` behind
Suspense, or a slow backend leaves a blank tab.

### `accentScript` / UI preference script

Inline-safe only because `getUiPreferences` checks every value against an allow-list.

## manifest.ts

### `theme_color`

Light `--primary`; change it together with the token.

## sitemap.ts

### `export const dynamic = "force-dynamic"`

A build-time sitemap would freeze whatever the API returned during the image build, usually nothing.

### `const STATIC_ROUTES`

Only pages an anonymous visitor can open (proxy.ts, lib/public-view.ts); /labs/catalog redirects to /login.

## robots.ts

Token links are kept out by X-Robots-Tag (next.config.ts), which a crawler reads only if robots.txt allows the fetch.

## Page titles

Every page sets `metadata` or `generateMetadata`; detail pages use the entity name through the same cached `apiGet` the
page uses. A layout naming a section must return `title: await sectionTitle(name)` (lib/server/section-title.ts): a
plain string drops the root template and pages below lose "| <brand>". The breadcrumb reads the current crumb from the
title (lib/use-breadcrumb-trail.ts).

## globals.css, `--spacing-11`

The root font is 14px, so `11` is 38.5px; below lg it is raised to 44px so every `h-11`/`size-11` is a touch target.
