# frontend/components/profile
## Two "solved" counts
Overview "Test questions solved" is `solved_total` (distinct coding questions right in assessments,
`GetDifficultyBreakdown`); Activity "Path Items Done" is `problems_solved` (done topics on tracked paths). They measure
different things, so keep different labels (issue #794).
## scroll-to-hash.tsx
Settings pages stream after `loading.tsx`, so the browser finds no `#section` on full load; each `SettingsSection` scrolls
to itself once mounted unless the reader already scrolled.
## submission-activity-calendar.tsx
Month labels (lib/profile/activity-calendar.ts): a week takes its month from its last day, and a label needs 3 week
columns or it is dropped, so labels never overlap on a phone.
## save-action-form.tsx
### `onReset`
React resets an uncontrolled form after its action even on error, wiping input. Forms that close or keep saved values
always prevent reset; forms that stay open for another entry prevent it only on error. Same in every `useActionState`
form with uncontrolled fields.
