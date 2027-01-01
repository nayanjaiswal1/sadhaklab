# frontend/app/(app)/dashboard/_components

Design notes moved out of code comments. Keyed by file and the line of code each note sat above.
Update the entry when you change the code it describes.

## age-chip.tsx

### `const TONE_CLASS = {`

Same 1-day / 3-day steps the mentorship escalation job uses (ESCALATION_LABEL).

### `since: string;`

When the item started waiting.

### `export function AgeChip({ since }: AgeChipProps) {`

"Waiting 2 days" chip for dashboard queues; the tone warns before the item escalates.

## section-header.tsx

### `size?: "section" | "subsection";`

"section" for page-level sections, "subsection" for headers inside cards.

### `id?: string;`

Heading id, for a section's aria-labelledby.

### `export function DashboardSectionHeader({ title, size = "section", link, id }: Dashboard...`

Single config-driven header for every dashboard section — title plus an
optional trailing link, so the markup can't drift between sections.

## attention-list.tsx

### `export function AttentionList({ items, empty }: AttentionListProps) {`

Every view answers "what needs me" with this list. A row with nothing to report is left out rather than shown as zero; a failed load is named by `LoadFailures` so it never reads as "nothing waiting".

## dashboard-route.tsx

### `export async function DashboardRoute(`

`/dashboard` opens the view saved on the account (`ui_prefs.dashboard_view`), else the first one the permissions allow. `/dashboard/<view>` is 404 when the permission is missing. Permission codes and view order: `lib/dashboard/views.ts`.

## views/organization-view.tsx

### `const ACTIVITY_DAYS = 30;`

ponytail: assigned work is read from the first 100 assignments; add a backend overdue filter when an org has more.

## views/teaching-view.tsx

### `export async function TeachingView(`

One screen for course authors and mentors. Mentor sections need `mentoring.manage_batches`, the course table needs `courses.create` and `courses.view_analytics`, grading needs `assessments.view_results`. The instructor and mentor roles stay separate.
