# backend/internal/weeklyrecap

## handler.go

### `Handler.RegisterRoutes`
Gated on `content.srs`, the Revision area the recap sends learners back to.

## render.go

### `kindOrder`
Activity kinds missing from it are not shown; add new kinds here.

## service.go / month.go

### `Service.Build`
Path summaries describe the user's current plan, so only the running week has them; monthly has none.

### `period.window`
A running period is compared with the same span of the previous one, clamped so a long month does not count its own
days twice.

## streak.go

### `MaxStreakLookbackDays`
A longer streak is reported as this many days.
