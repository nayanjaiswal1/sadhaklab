# backend/internal/habit

## models.go

### `var ColorPalette`

Fixed set so every color combination stays colorblind-safe. The order is mirrored as the literal SQL array in
`Repo.Create` and by `habits_color_check`.

### `var IconOptions`

Keep in sync with `frontend/lib/habits/icons.ts` and `habits_icon_check`. A custom emoji is only length-bounded
(`maxCustomIconRunes`, also in the CHECK); `""` means use the type or cadence default.

### `type Habit`

`TargetCount > 1` ("N times a week") and non-empty `Weekdays` are mutually exclusive weekly modes; daily and
monthly habits always have count 1 and no weekdays. Weekdays are Sunday=0, matching Go `time.Weekday`.

## repo.go

### `func (Repo) Update`

Changing color, icon or tags never rewrites completions, so past months stay as they were.

### `func (Repo) SetCompletion`

The count is capped at `target_count` in SQL.

## service.go

### `var builtinMetadataFields`

Server mirror of `frontend/lib/habits/type-schemas.ts`. `metadata` is unconstrained jsonb, so this key check
is the only input validation.

### `func (Service) listRange`

Widens the start to that week's Monday so a weekly completion starting before the range is included.
