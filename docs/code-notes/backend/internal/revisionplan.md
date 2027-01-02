# backend/internal/revisionplan

## models.go

### `ModuleSignal`
Only lessons with a knowledge-check attempt or a reflection carry signal; the AI reasons from these alone.

## prompt.go

### `ParseTopics`
A module_id the model was not given is nulled (hallucination; it would fail the FK).

## repo.go

### `Repo.CreateOrResetShell`
Old topics stay until `ReplaceTopics`, so a fetch during regeneration still shows the previous plan.

## service.go

### `Service.Generate`
Completion is checked server-side so a client cannot race it. `jobs.HandlerLLM` is referenced from `jobs` because
`jobs/handlers` depends on this package.
