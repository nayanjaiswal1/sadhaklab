# backend/internal/onboarding

## handler.go

### `func (Handler) HandleSave`
Only non-nil fields overwrite.

### `var uiPrefSpecs`
Unregistered `ui_prefs` keys are rejected: register a new setting here (and read it in the frontend).
`locale` (docs/dev/i18n.md) lives here, not in `user_profiles.language`, whose default hides whether the user chose.
`region`, `hour_cycle`, `week_start` default to "auto" (region follows the timezone, the others follow region).
`leaderboard_name` missing means off.
