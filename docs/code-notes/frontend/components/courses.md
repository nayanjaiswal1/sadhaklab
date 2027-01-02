# frontend/components/courses

## anon-lesson-page.tsx

### `AnonLessonPage`
Anonymous reading covers only `ANON_READABLE_TYPES`; other types need a signed URL or a user session.
Progress and notes live in localStorage; `AnonProgressMigrator` (app layout) merges them on login.

## course-docs-toggle.tsx

### import
Deliberate courses -> wiki dependency (boundaries allow-list in `vite.config.ts`).

## course-actions-menu.tsx

### `CourseActionsMenu`
Archive keeps progress; unenroll deletes it and is allowed for free courses only.

## course-filters.tsx

### `byNewest`
Every sort falls back to newest then id, so pages never reshuffle. Price bounds are major units, not paise.

## course-progress-provider.tsx

### `CourseProgressProvider`
One save queue for overview ticks and lesson "Mark as Complete". `skipChecks` is a ref so changing the
preference does not rebuild the queue and drop pending ops.

## course-sidebar.tsx

### `revealCurrent`
Scroll the list itself: `scrollIntoView` also moves the page. Same in `module-toc.tsx`.

## course-wizard.tsx

### save
Writes only the diff from the loaded tree. Deletes are best-effort: cascade may already have removed a module.

## design-canvas.tsx

### `Excalidraw`
Excalidraw CSS must be a static import: dynamic CSS import fails under Turbopack.

### `DesignCanvas`
`onChange` fires on mount, pan and hover: report only a changed drawing, or merely opening a board can overwrite
a newer save. The parent keys it by attempt id to remount.

## design-component-search.tsx

### component
Exists because Excalidraw 0.18's library has no search.

## design-feedback-panel.tsx

### component
AI feedback renders with `JournalMarkdown`, which does not load remote images.

## module-system-design-client.tsx

### `loadAttempt`
Open/switch saves pending edits, then reads from the server: the page's copy is stale once something is drawn,
and autosave would write it over the newer board. A failed save keeps the board open.

### `drawOnBoard`
Save first (the server reads the saved scene); block close and attempt switch until drawing finishes.

### `startFirstAttempt`
`startDesignAction` checks for existing attempts first: a Back-restored page would add a blank one.

### overlay
Portaled to `body` (the sticky right rail paints over a nested `fixed`). Esc does not close: Excalidraw uses it.

## guest-catalog.tsx

### `GuestCatalog`
Signed-out catalog: only published, opted-in courses (`/api/public/courses`).

## lesson-code-block.tsx

### `variants`
Several variants come from the `+` fence marker (`markdownToSegments`) and are real per-language sources.
Untagged fences are usually terminal output and get no header.

## lesson-compiler-toggle.tsx

### `bottomDockAllowed`
Code-level switch (`alwaysOrgEnabled` in backend `features/service.go`). Hidden below `md`: `LabFixedConsole`
does not render there.

## lesson-lab-provider.tsx

### `LessonLabProvider`
`LabWorkspaceContent` owns the only `useLabVerify` instance and reports it up, so the task cards and terminal
Check agree. Registers `currentPageLabId` so the provisioning watcher does not toast/redirect over this page.

## lesson-lab-workspace-pane.tsx

### `dockedLab`
Lessons force the `console` layout whatever layout the lab authored.

## lesson-mcq-question.tsx

### `LessonMcqQuestion`
Graded server-side against the stored answer key; never trust a client correctness claim.

## lesson-sql-check-question.tsx

### `LessonSqlCheckQuestion`
ponytail: graded client-side with sql.js (no server SQL executor); add a server sandbox if trust must tighten.
Records the attempt only; unlike `lesson-sql-challenge.tsx` it does not complete the module.

## lesson-notes.tsx

### `LessonNotes`
The same note is written by the MCP `apply` `lesson_note` op. `lessonPanel` URL param is shared with
`HighlightProvider`: one lesson overlay at a time.

## module-complete-button.tsx

### `hydrated`
`useCountdown` is 0 during SSR/hydration; lock for the full `minReadSeconds` until hydrated.
Use `aria-disabled` so the locked button can still show its tooltip.

## module-gate-provider.tsx

### `ModuleGateProvider`
Context because the check and both complete buttons sit in separate subtrees. `labCompleted` is meaningless when
`labRequired` is false, and comes from the server on `router.refresh()`.

## module-lab-required-toggle.tsx

### `ModuleLabRequiredToggle`
Per placement (`course_modules.lab_is_required`), not a property of the lab.

## module-progress-rail.tsx

### `ModuleProgressRail`
Below `xl` it stacks under the article so its actions stay reachable; callers hide `xl`-only children.

## practice-console.tsx

### `resultBody`
Submit results include hidden cases whose order does not match the samples, so show no sample input for them.

## practice-panels.tsx

### `work`
Layouts change only orientation so the editor stays mounted and keeps undo history.

## practice-result.tsx

### `runVerdict`
Mirrors the server's submit rule: the first failing case decides.
