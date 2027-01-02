# backend/internal/labkinds

## debug.go

### `graderScript`
Literals copied from `labs` (importing it would cycle); keep in sync with `labs.GraderScript`,
`GraderWriteupReview` and `DebugGradeMode*`.

### `CompletionPolicy`
The optional write-up needs a live session, so the session waits for the student's Finish.

### `debugSetupScript`
Runs as the lab user on both runtimes, so nothing student-writable runs privileged.

### `SessionPayload`
Security: never include root cause, fix, rubric or bundles.

## debug_compose.go

### `debugSlots`
One fault per slot except explicit chains; migration slots are ordered insertion points and exempt.

### `FnMatch`
Mirrors Python `fnmatchcase` (the grader engine): `*` also matches `/`.

## debug_render.go

### `renderSchemaVersion`
Params are already source literals and ticket text already substituted here, so the in-sandbox `mf-build`
only moves text and never interprets a parameter.

## kind.go

### `package`
`lab_definitions.lab_type` is the runtime/workspace shape; `lab_recipes.lab_kind` is the authoring plugin.
They map 1:1 today but are independent. Core `labs` must not special-case "debug": call `labkinds.Get` and
the `Kind` interface.

### `DefaultHintPenaltyPct`
Single source for the content generator and `labbuild` publish.

### `VariantView`
Bundles hold graders and are never serialized to students. `ProtectedManifest` files are never copied from the
student's container into the clean room.

### `HintContext`
Ground truth is never shown verbatim; `ReferenceFix` exists only for the AI-output leak filter.

### `CompleteOnFinish`
Module credit on required pass, session stays open until finish or deadline.

## registry.go

### `Default`
Kinds self-register in `init()`; no wiring in `main.go`.
