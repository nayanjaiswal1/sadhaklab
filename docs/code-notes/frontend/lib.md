# frontend/lib

## accounts.ts

### `MAX_DEVICE_ACCOUNTS`, `ACCOUNT_MISMATCH_MESSAGE`

Mirror backend `auth.MaxDeviceAccounts` and `middleware.AccountMismatchMessage` (the 409 for a stale `X-Account-Id`).

## change-requests.ts

### `toGatedState`

Gated org actions answer 200 (applied), 202 (queued for platform review) or 409 (identical request already waiting).

## constants.ts

### `DEFAULT_LANDING_PAGE_OPTIONS`

Keep in sync with `profile.ValidDefaultLandingPages` and the DB check `user_profiles_default_landing_page_check`.
Only routes with no feature or permission gate, so the chosen page is always reachable.

### `SIGNED_IN_REDIRECT_PATHS`

Never remember these as the last page: `/last-visited` would send the user there and the page would send them back,
looping forever.

### `WHATS_NEW_ICON`

Mirrors the `whats_new_entries_icon_check` constraint and `whatsnew.AllowedIcons`.

### `ASSESSMENT_MANUAL_STATUS_OPTIONS`

Only what `POST /api/assessments/{id}/status` accepts; "published" and "scheduled" go through `/publish` only.

### `WARM_POOL_MODE`

Reported by the warm-pool reconciler, never user-selected: sizing is automatic, and `fixed`/`off` come only from the
operator's `LABS_WARM_POOL_OVERRIDES`.

### Constants mirrored from the backend

Keep in sync: `ROADMAP_LIMITS` (`paths.GenerateRequest`), `REVISION_MAX_STEPS` (`paths/schedule.go`),
`PATH_ITEM_LIMITS` (`backend/internal/paths`, server authoritative), `DNS_VERIFICATION_LABEL`
(`orgs.DNSVerificationLabel`), `DEBUG_UI_MODE` (`labs/mission.go`), `HABIT_COLOR` (`habit.ColorPalette`, order is
the default rotation), `NOTE_COLOR` (focuswall models and `focus_wall_notes` checks), `WEEKDAY_OPTIONS` (0 = Sunday,
like Go `time.Weekday`), GitLab status and kind maps (`backend/internal/gitlab/models.go`), `TICKET_*`
(`backend/internal/tickets`).

### `ORIGINALITY_STATUS_LABEL`

Kept separate from the handoff maps although the states match today: they describe unrelated jobs and would drift.

### `FOCUS_IN_PROGRESS_LIMIT`

Not a cap: past it the learner is asked "add one more?" and can always continue.

### `LEARNING_LIMITS`

Soft limits of the day-by-day plan: they warn, never block.

## csp.ts

### `RAZORPAY_ORIGINS`

Razorpay Checkout opens its modal in an iframe from api.razorpay.com and posts telemetry to lumberjack.

### `buildLabConnectSource`

The lab terminal opens a WebSocket straight to labproxy, and the IDE reachability probe (`hooks/use-ide-frame-load.ts`)
fetches a preview URL that redirects to a per-session subdomain, so `connect-src` needs those origins.

### `buildCsp`

- Scripts need the per-request nonce with `strict-dynamic`; no `unsafe-inline`. `unsafe-eval` is dev-only.
- `wasm-unsafe-eval` allows WebAssembly for in-browser runtimes, not JS eval.
- `style-src unsafe-inline` is required by Tailwind and shadcn; `worker-src blob:` and `font-src data:` by Monaco.
- `frame-src` allows youtube-nocookie only for video embeds, plus lab preview subdomains, Turnstile and Razorpay.

## features.ts

### `FEATURES`, `FEATURE_META`

Entitlements are resolved by the backend from plan and add-ons; never decide access by comparing plan tiers.
There is no plan or price gate yet behind the Pro/Enterprise display (see `internal/features/service.go`).

## feature-context.tsx

### `FeatureFlagContextValue`

`entitlements` is what the user can use; `orgFeatures` is the org toggle. A feature can be on for the org but not in
the user's entitlements.

## labs.ts

### `has_run_script`, `provision_error`, `DebugSessionBlock`

Student-safety: the run script body never reaches the client; `provision_error` is trustworthy only when `end_reason`
is `no_capacity` (other failures carry internal detail); the debug block never holds the root cause, fix or rubric.

### `LAB_CHECK_CLIENT_TIMEOUT_MS`

Must exceed the backend batch deadline (`maxSubmitAllDuration`, 5 min).

### `LAB_ERROR_CODES`

Mirrors `backend/internal/labs/codes.go`.

### `isLabSessionAlreadyEnded`

An expiry job can win the race against the client's end request; the session is ended either way, so treat as success.

## legal-constants.ts

### `PRIVACY_LAST_UPDATED` and other facts

Legal pages state how data is handled: keep in sync with code and hosting config
(`k8s/chart/mindforge/values-ideapad.yaml`, `docs/ops/public-domain.md`, `docs/integrations/ai-connector.md`,
`docs/learning/captures.md`), not with marketing copy.

### `GRIEVANCE_*`, `BREACH_NOTICE_HOURS`, `SECURITY_REPLY_DAYS`, `SUBPROCESSOR_NOTICE_DAYS`

Public promises. The 7 day grievance limit is the law since February 2026 (IT Rules 2021, rule 3(2)): it can go down
but not up. After changing the Terms or Privacy Policy, also raise `LegalVersion` in `backend/internal/auth/handler.go`
so everyone is asked to accept again.

## nav.test.ts

### `ROLES`

Copied from `backend/internal/authz/testdata/role_matrix.golden.json`; re-copy when that file changes.

## nav.ts

### `ALL_NAV_ITEMS`

Items are filtered by effective permission codes, never role names. `/design`, `/interview` and `/load-test` have no
page yet, so they have no nav entry; their `FEATURES` stay defined (the in-course design canvas uses them).

### `isFeatureListed`

Must match `requireAccess` on the page: an item shows only if its page opens or offers an unlock. `alsoRequires` lists
extra layout gates (Interview needs `practice_ai`), with no unlock fallback.

### `BATCH_LABEL_HREFS`

Only the Groups item is renamed to the org's noun (Class/Cohort/Team); 1:1 mentoring keeps its own wording.

### `workspaces`

Gated on `projects.view`, not `projects.create`: anyone who can view can be invited into another's workspace.

## nav-strip.ts

### `BAR_HREFS`

The lead role comes from `availableViews` (`lib/dashboard/views.ts`), the same rule that picks the home page, so menus
and home never disagree.

## org-settings-nav.ts

### `ORG_SETTINGS_NAV`

Each `requiredPermission` mirrors the page's server guard. Domains, Authentication, Integrations and Data are
owner-only (`MANAGE_SECURITY`): they control who gets in, org credentials and full data export.

## platform-nav.ts

### `PLATFORM_NAV_GROUPS`

No label may repeat one used in the org menus, which are listed beside these (`lib/nav.test.ts` checks).
`ownerOnly` items are rejected by the API for staff; each owner-only page repeats its own guard. Staff do not see the
platform audit log because it records their own actions.

## platform-orgs.ts

### `ORG_DELETION_GRACE_DAYS`

Mirrors `platformorgs.DeletionGrace`.

## platform.ts

### `PlatformRole`

DB value `super_admin` is labelled "Platform owner" in the UI.

## platform-ai-usage.ts

### `cost_micros`, `budget_micros`

USD micro-dollars (1e-6 USD), not paise; a null budget means no limit.

## public-view.ts

### `PublicViewRoute`

The single place to open a route to anonymous visitors. It only lets them through the proxy: authorization stays with
each page (`components/shared/viewer-switch.tsx`).

## known-routes.ts

### `APP_TOP_SEGMENTS`, `isKnownAppPath`

A new top-level route must be added here (`known-routes.test.ts` fails otherwise). The proxy 404s signed-out visitors
on unknown paths instead of sending them to `/login`, and never records one as the last page.

## review-options.ts

### `buildOptions`

Option order is a pure function of the card id so server and client render the same list.

## routes.ts

### `homeHref`

"last visited" applies only when the app opens; as a click target it would bounce back to the current page.

## terminology.ts

### `Terminology`

"default" must reproduce the existing copy exactly, so orgs with no `org_type` see no change.

## ui-accent.ts

### `accentTriples`

A custom colour's lightness is adjusted per theme until it reads at 4.5:1, so any pick stays usable.

## ui-prefs-actions.ts

### `saveUiPreferencesAction`

Keys must be registered in backend onboarding `uiPrefSpecs`. `density` is kept in step with text size because older
clients and exports still read it.

## use-action-transition.ts

### `useActionTransition`

Use instead of `useTransition` for server actions that change a list: React stays pending until the refreshed page in
the action response fully arrives, so one hung loader leaves the list stale and the button disabled. After
`REFRESH_GRACE_MS` (`refresh-guard.ts`) the button is released and the page requested again.

## use-breadcrumb-trail.ts

### `useBreadcrumbTrail`

- A stale `<title>` from the previous page is ignored until the new one lands.
- `CrumbName` writes to `crumb-names.ts` because a `<meta>` streamed after the head stays in the body, unseen.
- Nav ancestors the user cannot open are omitted, so the bar never links to them.

## utils.ts

### `cn`, `safeNextPath`

Live in the shared `@nayanjaiswal1/kit` so every product gets the same fixes.

## unavailable.ts

### `unavailableNotice`

Org admins cannot toggle org features (the platform team does); a user-level override is fixed in Users by an admin.

## labs/watch-connection.ts

### `createWatchConnection`

Terminals are dropped on reconnect because the proxy resends snapshots; `run` stops a second socket when React
unsubscribes and resubscribes while a token is in flight.

## labs/live-resource.ts

### `createLiveResource`

Polls as well as listening to `lab_share` events: the learner must see who is watching even if the stream is down.
