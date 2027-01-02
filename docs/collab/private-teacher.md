# Private teacher

A small version of the app for one teacher and their own students. It is an organization with `org_type = 'tutor'`. It has its
own short menu and reuses booking, credits, homework and invites; there is no separate service.

## Where it lives

- Backend: `internal/tutor` (student list, one student, class group), `internal/sessions` (classes, credits, payments; see
  [session-booking.md](session-booking.md)), `internal/cohort` (homework).
- Teacher pages: `/students`, `/homework`, `/calendar/sessions`, `/mentoring/availability`, `/settings/session-booking`. Students use
  `/my-classes` and `/homework`. `/dashboard` sends both to their own first page.

## Rules

- **Who can be booked:** in this type an active owner, admin or instructor hosts classes, not only a mentor (`hostSQL` in
  `sessions/repo_sessions.go`). They appear for students once they have open times.
- **Class group:** all active students are in one group, "My students" (`my-students`). `tutor.EnsureClass` creates it and
  makes it equal to the active students each time the teacher or a student opens a page. Homework belongs to this group.
- **Chosen students:** either `homework.for_everyone` is true, or `homework_students` lists who it is for. Other students
  cannot see it, hand it in or get a message, and it does not count in their grade. If a chosen student is deleted, the
  homework does not become visible to everyone.
- **Shared links** are homework of the kind `material`. They have no points and cannot be handed in. `homework_opens` keeps the
  first time each student opened one. A teacher, or an admin viewing as a student, is not counted.
- **Rates** are credit packs. A pack of 1 class is the price of one class.
- **Payments** go straight to the teacher (cash, UPI, bank), so this mode has no online checkout. The teacher records the money
  and the number of classes (`reason = 'offline_payment'` in `session_credit_ledger`). Taking a payment back adds a second line
  with minus amounts; it cannot go below what was paid or what is left.
- **Permissions:** recording a payment needs `mentoring.manage_booking_policy`; the student pages need
  `mentoring.manage_session_booking`. An instructor therefore sees students but cannot record money.
- **Classes done** counts completed classes, and scheduled ones whose end time has passed. The teacher only has to mark a
  missed class.
- **Cancelling:** the student gets the class back before the cutoff. When the teacher cancels, the student always gets it back.
- **Messages:** the other person gets a notification and an email when a one-to-one class is booked, moved or cancelled, with
  the time in their own time zone.

## Flow

1. The teacher creates an organization of this type (or changes the type in Organization settings), and platform staff activate
   it.
2. The Students page lists what is left: open times, a permanent meeting link, how to pay, and at least one rate.
3. Adding a student emails an invitation and shows its link. It works for 7 days and only for that email address.
4. "Require credits to book" makes students pay first.
