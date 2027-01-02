# frontend/lib/server

## (all files)

Types a shared-lib module needs (calendar, sessions, tasks, tickets) are declared here, not in `lib/<feature>/types.ts`:
the boundaries lint (`vite.config.ts`) lets shared-lib depend only on shared-lib.
Never `export type { ActionResult }` from a `"use server"` file: the re-export leaves a dangling server reference.

## api.ts

### `ActionResult`

`code` is the backend's machine-readable error code: branch on it, never on `error` text. A 429 carrying its own code
(not `rate_limited`) keeps the backend's message.

### `clientIpHeaders`

Every server call must forward the browser's IP, or the backend's per-IP rate limits bucket all users as the Next
server (a few bad logins lock everyone out). The backend trusts the header only from `TRUSTED_PROXY_CIDRS`.

### `authHeaders`

`view_as` is a platform owner's read-only view of another account; the backend ignores it unless it is theirs and live.

### `apiGet`

Request-scoped `cache()`: no cross-user leak, and a no-op inside server actions, so reads after a write stay fresh.

### `fetchData`

- Reads time out (`READ_TIMEOUT_MS`), or a hung read keeps the refresh after a save pending. Writes have no limit: they
  may already have happened, and some wait for an AI answer.
- `authHeaders()` (reads cookies, marks the render dynamic) must run before `baseURL()`, which throws without
  `BACKEND_URL`; the other order fails `next build` prerendering.
- A forbidden GET redirects to `/unavailable?reason=permission` instead of 404, so a real route never looks missing and
  the raw backend message never reaches `error.tsx`. `org_mfa_required` goes to MFA setup.

### `BackendUnavailableError`

Unreachable or 502/503/504. The session is fine: show a retryable error, never treat it as logged out.

## auth-fetch.ts

### `authFetchWithCookies`

For flows that mint or rotate session cookies; `apiAction`/`apiGet` never capture them. It sends `device_id` and
`refresh_token` so the new session and the one it replaces both land in this browser's linked-account list.

## auth.ts

### `requirePlatformOwner`

Staff who are not owner get a 404, so the page's existence stays unknown.

## bootstrap.ts

### `getBootstrap`

- A part is absent when its endpoint failed, so each reader keeps its own fallback. `unavailable` is not "logged out":
  `getAuthMe` rethrows it.
- Returns early without `access_token` so public pages don't wait on a call that can only 401.

## bundles.ts

### `Bundle`

Enrollment and progress stay per course (docs/learning/courses.md "Bundles").

## calendar.ts

### `CalendarEvent`

Mirrors `backend/internal/calendar` `Event`. `assessment` is a virtual, non-persisted type from assessment due windows:
never send it on create or update; gate the UI on `is_virtual`. The list endpoint returns no attendees.

### `CreateCalendarEventInput`

`attendee_user_ids` takes existing org members only (role viewer); non-members and other roles go through `inviteAction`,
whose token is only emailed. Accepting needs a session whose verified email matches the invite.

### `getIcsFeedUrlAction`

The `.ics` feed needs a per-user token; the bare URL answers 400.

### `rsvpAction`

Returns the attendee row, not the event: splice it into the list.

## captcha.ts

### `captchaBypassHeaders`

This server's own calls (demo login, admin password reset) have no browser widget.

## claims.ts

### `getUnverifiedClaims`

Signature is not verified: UI scoping only. Never authorize on these values; ask the API.

## coupons.ts

### `Coupon`

Mirrors `couponResponse` (backend/internal/coupons/handler.go). Empty `course_ids` = any paid course in the org.

## courses.ts

### `getModuleTranslations`

Errors are swallowed on purpose: the lesson shows its original body without a language switcher.

### `findCourseBySlug`

`getCourses()` is the published catalog only; an enrolled course later unpublished exists only in `getEnrollments()`.

## features.ts

### `getFeatureConfig`

Per-user payload: never put it in the Next Data Cache, which keys on URL and not Cookie. The frontend trusts
`entitlements` as resolved by the backend and never re-derives it.

### `requireAccess`

Redirects to billing only when `lockedInfo` says a plan unlocks it; a member override that turned it off does not.

## legal.ts

### `resolveLegalGateRedirect`

Checked right after any session is minted, so a policy-version bump catches every sign-in path in one place.

## login-destination.ts

### `resolveLoginDestination`

- A single org is auto-switched so the access token carries `org_id` and permission reads work at once.
- The token just set is not in the cookie store yet, so it is forwarded by hand. The landing page is resolved here to
  avoid a blank redirect hop through `/`.

## mentoring.ts

### `PurchaseStatusResult`

The gateway redirect never grants access; only `enrolled: true`, set after the webhook confirms, does.

### `Receipt`

A plain payment receipt, not a GST invoice (docs/core/infrastructure.md).

### `CouponPreview`

Advisory: the backend recomputes the discount at checkout.

### `MentorProfile`

Stats are null when there is not enough data; never show a placeholder number.

## mfa-challenge.ts

### `startMfaStep`

The challenge token travels in a short-lived httpOnly cookie scoped to `/login`, never in the URL.

## payments.ts

### `FALLBACK_CURRENCY`

Must match the `PAYMENTS_CURRENCY` default in backend `config.go`. The currency is fetched, not mirrored into a
`NEXT_PUBLIC_` var, so there is one source.

## sessions.ts

### `Slot`

Taken slots are returned (rendered busy), not filtered out.

### `price_cents`

Minor units of `PAYMENTS_CURRENCY` (paise for INR): format via the payments config.

### `getMentorSlotsAction`

An action, not `apiGet`: the booking dialog refetches per day and must show failures inline.

## set-cookie.ts

### `parseSetCookie`

`Domain` is dropped on purpose so the auth cookies are first-party on the frontend origin.

## tasks.ts

### `getDayPlanAction`, `getBoardAction`

Page main reads: `unstable_rethrow` keeps `apiGet` redirects working instead of a `NEXT_REDIRECT` toast.

### `reorderBacklogAction`

Send every planned task id: the backend moves any omitted planned task back to inbox.

## ui-prefs.ts

### `getUiPreferences`

Every value is checked against an allow-list because it is written into an inline script.
