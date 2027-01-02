# frontend/components/layout
## account-sync-guard.tsx
### `AccountSyncGuard`
Declares which account the page was rendered for (apiFetch sends it as `X-Account-Id`) and blocks the page once another
tab switched accounts. The overlay stays up until the hard navigation, so the old account never flashes.
## use-account-actions.ts
### `useAccountActions`
Account switches use full navigation (`window.location.assign`): every cached server render belongs to the old account.
## adaptive-shell.tsx
### `AdaptiveShell`
Picks app shell or public shell (routes the proxy opened to anonymous visitors, lib/public-view.ts). Layouts use it;
pages never pick a shell themselves.
## device-timezone-sync.tsx
### `DeviceTimezoneSync`
Fills the device zone only for accounts with none saved (local-hour jobs like the nightly digest would otherwise fire
at UTC). Never overwrite a zone the student chose.
## hover-prefetch-link.tsx
### `HoverPrefetchLink`
Full prefetch only on hover/touch: viewport full-prefetch of every nav link would cost dozens of server renders per visit.
## mobile-nav.tsx
### `isReady`
Bottom nav has 4 slots at most; skip feature-gated items AccessGate would hide or lock, or they occupy an empty slot.
## nav-link-hint.tsx
### `NavLinkHint`
Must be a child of `<Link>` (`useLinkStatus`). Opacity only, always mounted, and `absolute` so the title never rewraps;
the caller supplies a `relative` parent and offsets. Delayed 100ms so prefetched navigation never flashes it.
## recap-opt-in-gate.tsx
### `RecapOptInGate`
The backend decides what is unanswered and whether the org offers the nightly recap. A failed check means no prompt,
never a broken page.
## sidebar.tsx
### `collapseListeners`
Collapsed state is read from localStorage via useSyncExternalStore (not state + mount effect): no hydration mismatch,
cross-tab sync.
## top-bar.tsx
### `PageSearch`
Admin lists (users, roles, assessments, group people, labs catalog) are deliberately not here: each has its own
`components/shared/list-search.tsx` box querying the backend, so the header box stays the global finder there.
## top-nav-finder.tsx
### `selected`
cmdk does not re-select when the list changes under a controlled query, so always drive the selection.
### `findOnPage`, `applyToPage`
A page with its own list is filtered through its URL param (Enter opens a row only after the arrows picked one);
otherwise the typed text is searched on the page like Ctrl+F.
### Tab / Shift+Tab
The level chips and trail live in a popover outside the tab order, so Tab steps through them from the box; at either
end focus moves on so keyboard users are never trapped.
### `useKeyboardShortcut`
An instance hidden by the layout ignores the shortcut (the finder is mounted more than once).
## top-nav-strip.tsx
### `usePageVisitTracker`
Visits are counted here, not in the finder: the finder is mounted three times and would count each visit three times.
### `grid-cols-[auto_minmax(10rem,1fr)_auto]`
Pills size to content and the finder takes the rest (min 10rem), so a long strip cannot slide under the search box.
### `vscode` "Menu" dropdown
The notebook's VS Code-style bar hides the nav pills; the dropdown keeps the main nav reachable (QA #816).
