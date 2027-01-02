# backend/internal/platformaudit

## audit.go

### `Record`
Every platform staff mutation calls it with the same transaction as the change, so both commit or roll back together.
