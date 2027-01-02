# backend/internal/platformsettings

## platformsettings.go

### `SignupMode`
`SIGNUP_MODE` only supplies the value until one is saved. Read per request, so every replica sees a switch at once.

## sitestatus.go

### `Banner`
The row's `updated_at` is the banner version, so editing brings back a dismissed banner.

### `Maintenance`
While enabled the API refuses writes from everyone but platform staff.

### `saveJSON`
Change and audit entry are written in one transaction.
