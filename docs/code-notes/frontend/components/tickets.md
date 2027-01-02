# frontend/components/tickets
## create-ticket-dialog.tsx
Category and priority are deliberately not asked; staff triage them.
## ticket-chat-panel.tsx
Floating panel is for support tickets only; mentorship tickets use the full chat page
(app/(app)/mentoring/tickets/[ticketId]/chat).
## ticket-status-select.tsx
Support tickets only; mentorship tickets change status through claim/assign/close/change-request approval
(backend tickets `Service.SetStatus`).
## ticket-thread.tsx
### `TicketThread`
Shared by the support panel, mentor ticket chat and mentor DM page.
