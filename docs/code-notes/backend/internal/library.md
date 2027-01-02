# backend/internal/library

## models.go

### package
Separate from courses, labs and assessment because labs already imports courses; a shared insert helper in either
would be an import cycle. Labs and quizzes are placed by reference, notes lessons are copied. `debug` is a
lab_definitions row with a lab-kind type, listed separately for its filters.

## routes.go

### `New`
Takes the router's existing labs service: it is stateful (warm pool, runtime, Redis), so do not build a second one.

### `Handler.RegisterRoutes`
Every route, including list, preview and try, needs `courses.edit`: this is authoring, not a student picker.

## handler.go

### `WriteError`
Exported so build publish/preview report placement and lab-start errors identically.

## service.go

### `Service.List`
Unknown kinds are dropped, not errors: a stale filter chip must not 400 the search.

## repo.go

### `Repo.List`
`debug` is a filter, not a kind: debug labs are returned as `lab`, so placing and trying them works unchanged.

### `Service.AttachTx`
The single placement path (build publish calls it inside the tx that creates the lab). Locking the section with an
org-scoped query is the "actor may edit this course" check. Position shifting relies on
`course_modules_section_id_position_key` being DEFERRABLE INITIALLY DEFERRED. The audit log is written in the same tx.

### `Service.resolveAttachModule`
Applies the same image allowlist as StartSession, so a lab students could never launch fails at placement.
