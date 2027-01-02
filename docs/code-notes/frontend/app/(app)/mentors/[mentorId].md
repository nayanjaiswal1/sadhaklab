# frontend/app/(app)/mentors/[mentorId]

## page.tsx

### `hasMentorshipHistory`
Only approximates the backend's `HasBeenMentoredBy`: a ticket's `assigned_to` is overwritten on reassignment, so a
swapped-out mentor is missed. The feedback service still enforces it server-side.
A student may hold several tickets, so this mentor can be assigned on just one of them.
