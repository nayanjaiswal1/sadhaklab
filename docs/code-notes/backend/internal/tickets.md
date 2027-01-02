# backend/internal/tickets

## models.go

### `package tickets`
Shared core for support and mentorship tickets on `conversations`/`messages`. Mentorship lifecycle (claim, assign,
escalation, change requests) stays in `internal/mentoring`.

### `KindSupport` / `KindMentorship`
`kind='direct'` (mentor DMs) is owned by `internal/mentoring` and must never be reachable through ticket queries.
`Filter.Kind` is required for that reason.

### `IsValidStatus`
`conversations.status` has no CHECK constraint; this is the only guard.

## repo.go

### `TicketColumns`
Exported for `mentoring`'s claim/assign/close queries. Its subqueries use unqualified outer columns so one list works
in SELECT and in INSERT/UPDATE ... RETURNING.

### `emailSendHandler`
Literal copy of `handlers.HandlerEmailSend`, to avoid a cross-domain import for one constant.

## service.go

### `Service.SetStatus` / `Service.SetProperties`
Support only. Mentorship status changes go through `internal/mentoring`, which keeps invariants such as `assigned`
always having `assigned_to`.

### `Service.CreateSupportTicket`
Category and priority are not caller-supplied: triage is a staff decision.

### `threadDomain`
All mails of one ticket set In-Reply-To/References to a synthetic root id so clients thread them. Enqueue failures are
logged, never returned: a notification problem must not fail the ticket write.

### `Service.notifyReply`
Covers mentorship too: escalation mails stop once a ticket is assigned, so its replies would otherwise notify no one.
