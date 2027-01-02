# frontend/lib/assessments

## answer-sync.ts

### `AnswerSync`

A failed save is retried rather than graded as blank. Only a question's latest value counts: late results for older
values are ignored.

## config-schema.ts

### `ASSESSMENT_SCOPE_OPTIONS`

Only user-pickable parent types. course/module/roadmap/group are set by their own builders.

### `modeFromProctoring`

No mode field is persisted: any proctoring flag on means "proctored".

## server.ts

### `startAttempt`

A POST called from a server component to get the question set, so it lives with the reads.

## types.ts

### `SESSION_SUPERSEDED_MESSAGE`

Exact text of backend `ErrSessionSuperseded`; any mutating action can return it, and callers show a blocking "moved to
another device" state. Lives here because server-action modules may export only async functions.

## use-devtools-detector.ts

### `useDevToolsDetector`

Outer vs inner window size, 160px threshold to clear browser chrome. Cannot see undocked DevTools; the shortcut
blocking in `use-proctor` covers that path.

## use-proctor.ts

### `useProctor`

Client signals only: the server persists them and is authoritative for auto-submit.

### `pausedRef`, `onEventRef`, `mountedRef`

Refs so timers and listeners read current values without resubscribing, and nothing fires after unmount.
