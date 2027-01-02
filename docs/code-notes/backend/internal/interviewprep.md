# backend/internal/interviewprep

## handler.go

### `type Handler`

`Service` is exported so `mcpconnect` uses the same instance and rules as the HTTP handlers.

## report.go

### `func (Service) GetReport`

Generated once and cached (`SaveReport` writes only while `report IS NULL`). The conceptual or behavioral
round has no submit step: it is complete when every question in its practice session is answered, even if AI
feedback has not finished. Quick plans never get a report.

## service.go

### `const codingTimeLimitMs, codingMemoryLimitKb`

Plans can no longer be created (no create endpoint or generation code); existing plans stay readable and
answerable.

### `func (Service) noteCoding`

The idempotency key includes the code fingerprint: new code is a new attempt, the same code replays onto the
same row.
