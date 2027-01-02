---
paths:
  - "frontend/**/*.tsx"
  - "frontend/**/*.css"
---

## Responsive (day 1)

Mobile-first, unprefixed classes first. `sm` 640 2-col, `md` 768 form rows, `lg` 1024 sidebar + 3-col. Below `lg`: 1-col with
bottom-nav, sidebar is `.sidebar-drawer` (never an icon rail). `lg` and up: sidebar, no bottom-nav. By review, not lint:

1. Touch targets at least 44px: `.touch-target` or `size="default"`.
2. `h-dvh`/`min-h-dvh`, never `h-screen`; `w-full`, never `w-screen`.
3. List tables (row = record): kit's `<ResponsiveTable>`. Matrix or grid tables: `.table-responsive`. Every `<tr>` is
   `whitespace-nowrap`; `whitespace-normal` only on a specific `<td>`.
4. Modals: `.modal-responsive` on `<DialogContent>`.
5. Fixed-bottom elements need `env(safe-area-inset-bottom)` (`.bottom-nav`, `.app-header`, `.sidebar-drawer` have it). Never
   remove `viewportFit: 'cover'` from `app/layout.tsx`.
6. No bare `w-[Npx]`: use `w-full sm:w-[Npx]`.
7. A grid or flex cell with code, slug, UUID or email: `min-w-0` on the item plus `truncate` or `break-all`.
8. Never `overflow-x-hidden` on html/body, desktop-only styles, or breakpoint grids that duplicate `.grid-responsive*`.
