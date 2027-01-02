# Multi-account

One browser can hold up to 5 signed-in accounts and switch between them without a password. One account is active at a
time, per browser and not per tab.

## Where it lives

`backend/internal/auth/accounts.go`, `frontend/lib/client/account-sync.ts`, `frontend/app/actions/account-actions.ts`,
`frontend/components/layout/account-sync-guard.tsx`. Only the switch route needs the `multi_account` feature.

## Rules

- The `device_id` cookie (httpOnly, 400 days) only identifies the browser. Only its hash is stored, and it grants nothing
  without a live session family.
- Every sign-in ends in `mintSession`, which links the account to the device. It also links the session the browser
  already had, so "add account" is just a sign-in while signed in. For this, sign-in calls must forward `device_id` and
  `refresh_token` (`frontend/lib/server/auth-fetch.ts`).
- Switching creates a token inside the target's existing family and revokes that family's old one in the same statement.
  It must not touch the family being left: rotating it would look like token theft on the way back.
- Switching answers 404 if the account is not linked or its session has ended, 403 if the account is locked.
- At the cap the least recently used link is removed; that session stays valid and sign-in is never blocked.
- Sign-out-all locks users in sorted order, which avoids deadlocks.
- Keep per-browser state keyed by user id (practice drafts), and clear the `last_page` cookies on a switch, so nothing
  of one account shows in another.
- After a switch use a full page load. Other tabs learn of it over a BroadcastChannel, and every browser API call sends
  `X-Account-Id`; a mismatch gives 409 and the tab asks for a reload.
- `/login?add=1` must show the form even when signed in.

## Limits and open problems

- Anyone at an unlocked browser can switch to a linked account without a password or MFA. "Sign out of all" is the way
  out on shared computers.
- A `proxy.ts` refresh already running with the old cookies can undo a switch. The three cookies are always set together,
  so the state is never mixed.

## Not built

Choosing an account while signed out. `GET /api/auth/accounts/device` exists but `/login` does not use it. `ponytail:`
switching needs a signed-in session; a signed-out switch would need a public endpoint.
