# frontend/app/(app)/calendar

## calendar-grid.tsx

### `eventDetail` / `detailFetchedForRef`

GET /events never includes attendees; detail is fetched once per selected id, from clicks and from a `?event=` deep link.

### RSVP merge

The RSVP endpoint returns no name/email: merge into the loaded attendee, do not replace.

### `window.open("", "_blank")`

Open the tab before the await or popup blockers drop it (lost user gesture).

## calendar-math.ts

### module

Native Date in browser-local time; API values are UTC ISO strings. Weeks start Sunday.

### `const endLabel`

`{day, year}` without month makes Chrome's Intl print "(day: 11)", so that case is built by hand.

## event-block.tsx

### checkbox and `shrink-0`

The checkbox sits beside the row button (separate tab stops, own 44px target). Without `shrink-0` on both lines a short
event squeezes the title to a sliver.

## event-panel.tsx

### `EventPanel`

Rendered with `key={event.id}` so the notes draft re-initializes without an effect. After a cancel or an edit that may
detach a recurring occurrence, the parent refetches the range instead of reconciling ids.

## invite-form.tsx

### `INVITE_ROLE_OPTIONS`

External invites can be only editor or viewer (`IsValidInviteRole`, backend/internal/calendar/models.go).

## month-view.tsx

### tint overlay

The grid gutters are the parent's background, so a translucent cell background would bleed through.

## quick-create-popover.tsx

### `QuickCreatePopover`

Height capped to Radix's measured space with fields scrolling; month cells open it sideways to use full height.

## time-grid-header.tsx

### `const isCreatingHere`

The popover anchors to the day header, not the slot: the grid scrolls on its own and would carry the anchor away.

## use-now.ts

### `useNow` / `getSnapshot`

Same Date instance per minute (useSyncExternalStore needs a stable snapshot); null during SSR to avoid hydration
mismatch.
