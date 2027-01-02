# frontend/app/org/setup

## actions.ts

### `saveStep4Action`
Activation is owner-only and queued for platform approval (202); an identical pending request answers 409.
Both end on settings, which shows the request.

## page.tsx

### `orgId`
`?org=` wins over the session org: creating an org does not switch the session. Every step link must keep it
(`ROUTES.orgSetup`). An unreadable id is a 404.

### `SETUP_DONE_STATUSES`
Setup runs once; an `onboarding` org keeps the wizard so failed activation can be retried.
