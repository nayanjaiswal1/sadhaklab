# frontend/lib/habits

## dates.ts

### `daysInMonth` and the other date math

Dates are `YYYY-MM-DD` strings computed in UTC so server and client renders never differ by timezone.

### `elapsedDays`

Streaks count only days that have happened, or future zero cells would break a current streak.

### `weekdayOfDay`, `weekStarts`

Sunday = 0 as in Go `time.Weekday`; weeks start Monday like backend `mondayOfWeek`, unclipped at month edges (a month
can span six).

## icons.ts

### `HABIT_ICONS`

Keys must match `habit.IconOptions` and the `habits_icon_check` constraint.

### `MAX_CUSTOM_ICON_LENGTH`

Soft UI cap only; the backend's 8-rune cap is authoritative.

## summaries.ts

### `sleepSeriesForMonth`, `parseWakes`

Missing days are omitted, never plotted as a false zero. Sleep duration wraps past midnight.

## type-schemas.ts

### `BUILTIN_FIELDS`

Must match `builtinMetadataFields` in `backend/internal/habit/service.go`.

### `zodForKind`

A blank number or slider is omitted, not coerced to 0.
