# Frontend rules (non-negotiable)

Shared UI comes from the kit package (`@nayanjaiswal1/kit`, [docs/dev/shared-kit.md](../docs/dev/shared-kit.md)): primitives
in `kit/ui/*`, `kit/hooks/*`, `kit/lib/*`, common classes in `kit/styles/components.css`. There is no `components/ui/` here.
Bugs already paid for (popovers in dialogs, `min-w-0`, double page padding):
[docs/dev/frontend-gotchas.md](../docs/dev/frontend-gotchas.md). Rules that load by path: `.claude/rules/frontend-data.md`,
`frontend-gating.md`, `frontend-responsive.md`. UX skills: use them for patterns, a11y, timing and chart choice; ignore their
colours and typography.

Lint is `vp lint` (oxlint), configured in `vite.config.ts`: `bun run lint`, `bun run lint:strict` (zero warnings). It enforces
headings, palette classes, `dark:`, `text-[Npx]`, native date inputs, `any`, `!`, floating promises and type imports. Rules
marked (review) are not checked by any tool.

## Colour

- Cool slate surfaces, white cards. All text on card, popover, secondary and sidebar uses the page's slate ink; never add a
  warm grey. Contrast at least 4.5:1 on page, card, muted and its own 10% tint for `--primary`, `--ai`, `--muted-foreground`,
  `--success`, `--warning`, `--destructive`, `--expert`; re-check before changing a token.
- `--primary` (blue) = human: buttons, CTAs, links, progress. `--ai` (cyan) = AI panels, hints, generated content
  (`.ai-surface`, `.ai-badge`). Never mix.
- `--ring` follows `--primary` (theme and accent setting), never a fixed colour. A colour with a fixed meaning (status,
  difficulty) gets its own token, never `--primary`: the accent setting can make it white, like body text.
- Tokens live only in `app/globals.css`. New colour: `:root` + `.dark` + `@theme`, then use the semantic class.
- Never: raw palette classes or `white`/`black` (use `text-foreground`, `text-muted-foreground`, `bg-muted`,
  `bg-background`), `dark:*`, `bg-[#fff]` (review), `style={{ color }}` (review; inline style only for a dynamic `--var` or
  computed size). Disabling a lint rule needs a reason after `--`.
- Theme toggle only in Settings (`components/preferences/appearance-panel.tsx`), never in headers or layouts. One exception:
  the public footer (`LandingThemeButton`), because signed-out visitors have no Settings.
- PWA: `theme_color` in `app/manifest.ts` must match `--primary`, `themeColor` in `app/layout.tsx` must match `--background`.
  Icons in `public/icons/` (maskable: logo in the 80% safe zone).

## Type, spacing, motion

- Base 14px (`html` 87.5%). `text-xs` 12 (the floor), `sm` 13, `base` 14, `lg` 16, `xl` 18, `2xl` 22. Line height comes from
  the size; no fixed leading on `p`. Fonts: `--font-plus-jakarta` (UI), `--font-jetbrains-mono` (code).
- Headings take a role class, never a size or weight utility: `.page-title` = bare `h1`, `.section-title` = `h2`,
  `.subsection-title` = `h3`, `.section-label` = small uppercase label (mono labels: `font-mono text-xs uppercase
  tracking-wider`). Only `components/landing/` and the Focus Wall wordmark have their own scale. Base `h1`-`h4`, `p`, `a`,
  `code`, `body` are styled globally, never per component.
- Page title and subtitle always go through `<PageHeader title description>` (an element for inline links), never a loose
  `<p>` after it: the header keeps the title-subtitle gap smaller than the gap to the content.
- Cards: `.card-base/-raised/-interactive` already have `p-5` and a radius; add only `p-4` (compact tile) or `p-0`
  (edge-to-edge), no `rounded-*`. Input `px-3 py-2.5`, button `px-5 py-2.5`, page gutter `.page-container` (no `py-*` on it).
  Radius: `sm` badge, `md` input, `lg` card, `xl` feature card.
- Motion: `duration-fast/normal/slow`, `ease-smooth` for hover, honour `prefers-reduced-motion`, no bounce or spring. Every
  switcher animates its active pill (`.segmented` / `.segmented-pill` with `--i` / `.segmented-item`), never a static swap.
- Z-index: named layers only, never `z-[N]` (review): `z-raised` < `z-sticky` < `z-overlay` < `z-modal` < `z-dropdown` <
  `z-toast`. Popper components must out-rank `z-modal`.

## Reuse, don't reimplement

Classes in `globals.css` or kit's `components.css`: `.app-shell/-sidebar/-main/-header/-content` `.sidebar-drawer`
`.bottom-nav(-item)` `.touch-target` `.table-responsive` `.stack-sm/md/lg` `.grid-responsive(-2/-4)` `.grid-stats` `.card-grid`
`.modal-responsive` `.safe-*` `.page-container(-sm)` `.page-header` `.form-stack` `.prose-content` `.empty-state`
`.divider-label` `.kbd` `.skeleton` `.difficulty-*` `.progress-track/-fill` `.segmented*` (icon switch) `.segment-track/-item`
(labelled switch) `.card-actions` (row menu cell in a phone table card). Same multi-class string twice: make a named utility.
`globals.css` holds tokens, base and cross-feature classes only; component CSS stays local.

## Code

- UI: kit primitives only, no raw `<input>/<button>/<select>/<textarea>`. Variants via `cva()`, callers pass
  `variant`/`size`; `cn()` for class names. Extract a shared component before a global utility.
- Forms: react-hook-form + zod, no `useState` for fields. Schema above the component, `z.infer` type, errors in
  `<FormMessage />`. Use kit's `FormInputField`, `FormSelectField`, `FormTextareaField`, `FormSwitchField`; dates use
  `DateInput`/`FormDateField` (`components/shared/date-input.tsx`). New control shape: new typed primitive. No config-driven
  forms for fixed API contracts.
- Components: at most 300 lines and 2 `useState` (else a hook or URL params), one per file, props interface above. No
  `useEffect` for data: server components, `use()`, URL state. Never `fetch()` in `useEffect` (review).
- `"use client"` only for browser APIs, handlers and hooks, at the leaf, never a whole layout or page.
- TS: `unknown` + narrow or zod instead of `any`; no `!`; named exports except Next pages and layouts; `@/` alias only; no
  barrel `index.ts`; files `kebab-case.tsx`.
- Structure: `components/<feature>/`, `app/(app)/<feature>/`, `lib/<feature>/`. Move to `components/shared/` only when an
  unrelated feature reuses it. A cross-feature import needs an edge in `boundaries/dependencies` (`vite.config.ts`).
- URL state (search, filters, sort, page, open modal) via `nuqs`; a refresh restores the UI.
- Tabs, section switchers and kind filters are path segments (`/settings/profile/preferences`), never `?tab=` or `?kind=`: one
  `page.tsx` per tab, or `[[...tab]]` validated against a list with `notFound()`. Old query links `redirect()` to the path.
- Route paths come from `lib/routes.ts`. Every new page needs an entry in a nav list or `SEARCH_ENTRIES`
  (`lib/search-nav.ts`) with the same feature and permission as its guard; a new settings section too (`#id` anchor).
  `lib/search-nav.test.ts` fails on an unlisted page.
- Options: no hardcoded option lists in components. Static ones in `lib/constants.ts`; per-org or per-user ones are fetched
  server-side and passed as `options: {label, value}[]`.
- Next: `next/image` with `sizes`, `next/link`, `next/font`, `notFound()`, `redirect()`. Monaco, React Flow, TipTap and
  Recharts via `dynamic(..., {ssr:false})`. Toasts: Sonner only.
- A11y: semantic HTML, `aria-label` on icon-only buttons, never override the focus ring or keyboard navigation.
- Tests: vitest runs only `lib/**/*.test.ts` and `tools/**/*.test.ts`, so put testable logic in `lib/`.
- `vendor/notion-table` is a copy: fix it in its own source repo, then copy it in.

## Saving user changes

Queue them, never a request per click. `lib/paths/save-queue.ts` batches progress changes into one `POST /api/progress/bulk`;
kit's `DebouncedSaver` (`kit/lib/debounced-saver`) merges a settings-like record. Both debounce, keep one request in flight and
flush when the tab hides. Show the result at once from a function that mirrors the backend rules
(`lib/paths/progress-ops.ts`), keep the server's answer on screen until fresh page data arrives (no flicker), and on failure
toast and roll back.

## Anonymous-viewable routes

One address serves signed-in and signed-out visitors (`/courses`, `/paths/<slug>`); never a separate `/public/...` copy.

1. Add it to `PUBLIC_VIEW_ROUTES` in `lib/public-view.ts`: `proxy.ts` then lets cookie-less visitors in, and `AdaptiveShell`
   gives them the slim public shell. This only skips the login wall; it authorizes nothing.
2. Make the page `<ViewerSwitch anonymous={...} member={...} />` (`components/shared/viewer-switch.tsx`).
3. In the anonymous body do the real access check with `apiGetPublic` (Data Cache), then `redirect` to `/login?next=` or
   `notFound()` when the item is not public. Authorization stays server-side.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
