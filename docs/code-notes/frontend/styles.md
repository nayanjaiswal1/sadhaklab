# Styles

## frontend/app/globals.css
- This file is the single source of visual values: components never hardcode colours, radii, shadows or z-indices, and raw hex is banned in JSX class names.
- `font-size: 87.5%`: the root is 14px, so every rem is relative to that. The user's text size is set inline on `<html>` as a percentage of 16px.
- `--spacing-11` is raised below `lg`, because 2.75rem is only 38.5px on the 14px root and touch targets need 44px.
- `--habit-*`: validated colour-blind-safe order. Do not reorder without running the palette validator again. Kept as hex so no conversion drifts from the validated values.
- `--terminal-*` and the `--fanout-*` landing accents are the same in both themes on purpose.
- `--brand` and `--ring` follow `--primary`, which the accent setting changes. `--expert` is fixed so that no accent can wash it out.
- `--muted-foreground` and the other text tokens hold at least 4.5:1 on page, card, muted and their own 10% tint; `--input` holds 3:1 (WCAG 1.4.11).
- `.dark --shadow-ink` stays black: a light ink would turn every shadow into a glow.
- `color-scheme`: without it the native date-picker icon nearly disappears on dark inputs.
- `html[data-accent="custom"]`: `lib/ui-accent.ts` sets the two triples inline, already adjusted to read on each theme.
- `html[data-nav="top"] .top-nav-column`: pages are left-aligned, so without the sidebar they need a centred column. Full-bleed screens (course player) are not wrapped in it.
- `sticky-rail`: use it instead of bare `sticky`. Chrome gives a sticky element its own stacking context, and with `z-index: auto` it
  paints over a `fixed` overlay whatever the overlay's z-index is.
- `scrollbar-gutter: stable` is on `<html>`, so `body[data-scroll-locked]` must not add padding for the bar a second time.
- Paragraphs inside filled surfaces inherit the text colour; the base `p` colour would vanish into the background.
- `:focus-visible` is defined once. `.editor-surface` is the only exception (its caret is the indicator). `.focus-inset` draws the ring inside where a scroll box would cut it.
- `*` scrollbar rules: Firefox has no `::-webkit-scrollbar`.
- `.app-content .page-container` and `.page-header` drop their padding, because `.app-content` already pads.
- `.live-preview-card`: primary tint only; the cyan `ai` colour is reserved for AI-generated content.
- `.theme-icon-*`: a CSS-only swap, both icons are server-rendered, so there is no hydration mismatch.
- `.app-subheader`: in-page sticky bars must be offset by the header height, or they hide the header's menu button.
- `.above-bottom-nav`: the nav is 4rem plus the safe area; a static offset undercounts on notched phones.
- `env(safe-area-inset-*)` is always 0 unless the viewport meta tag in layout.tsx has `viewport-fit=cover`.
- `min-h-dvh`, not `min-h-screen`: 100vh is cut off by mobile browser chrome.
- `.defer-render`: `auto` keeps each row's drawn height, so the scrollbar does not jump.
- Brand loader stays hidden for its first 300 ms, so fast loads never flash it.
- `.qr-surface` stays light in every theme: a QR code needs its light quiet zone to scan.
- Monaco's "show keyboard" textarea is hidden for `pointer: fine`, where it overlaps the first code line.
- `[dir="rtl"]` rules: reasons are in docs/dev/i18n.md. `:lang(hi)` has no letter spacing because Devanagari joins its letters.
- `[role="switch"]` resets its size: the thumb travels a fixed distance, so the tap area grows and the track does not.
- `@supports (anchor-scope: --segment)`: without anchor support the selected option keeps its own background.

## frontend/app/(standalone)/now/now.css
- Classes are prefixed `.wn-` so nothing leaks into the shell. Only the greeting changes by time of day, not the palette.
- `.wn-focus` is always dark on purpose, in both themes.

## frontend/components/focus-wall/focus-wall.module.css
- `.wall` is itself the fullscreen element (`use-fullscreen.ts`), so `:fullscreen` is the only state; "The Wall" look stays under `.wall:fullscreen`.
- `.thread` is `display: contents`: a box would become the containing block of the absolutely placed SVG and pin and misplace both.

## frontend/components/gitlab-planning/planning.css
- Everything is scoped under `.ae`, and its tokens alias globals.css: do not add a second palette.
- The `p` reset sits in `@layer base`: the app's base gives every `<p>` a line height and colour, and utilities must still win.

## frontend/components/habits/daily-habit-wheel.module.css
- `pathLength=1` on every line gives them one dash animation without measuring. The stagger is an inline `animationDelay`, inert under reduced motion.

## frontend/components/paths/revision-schedule-form.module.css
- The enlarged stepper arrows work in Chromium and Safari only; Firefox keeps its own.

## frontend/components/shared/tiptap-editor.module.css
- Shared by every TipTap editor so they do not drift; it styles contenteditable output that utility classes cannot reach.
