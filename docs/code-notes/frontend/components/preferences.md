# frontend/components/preferences
## appearance-controls.tsx
Theme is saved on this device only; the rest of the appearance is saved on the account.
## notifications-panel.tsx
### `set`
Always send the whole notifications map: the backend replaces it, and keys the page never shows must survive.
## preferences-workspace.tsx
### `values`
After a failed save the screen reverts to what the server holds.
## schedule-panel.tsx
### `sliderMax`
A goal saved above the slider range stays editable instead of being silently clamped.
### goal null
Shows "Not set", not a slider that looks like a saved 0 h (QA #626).
## segmented-option.tsx
### `itemWidth`
Items need equal width so the sliding pill (`translateX(i * 100%)`) lines up.
## notification-channel-matrix.tsx
Keep the positioned wrapper: pre-hydration switches render an absolute hidden checkbox that otherwise widens the page
on phones.
