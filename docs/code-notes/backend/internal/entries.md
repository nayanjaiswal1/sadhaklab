# backend/internal/entries

Journal and diary entries are rows of `concept_sections` (journal rows: `source = 'journal'`).

## diary_handler.go

### `Handler.UpdateDiaryDay`, `Handler.AnalyzePreview`, `Handler.FixEnglish`

Saving never triggers analysis. Preview and FixEnglish write nothing and run on the posted (maybe unsaved) text.

## diary_models.go

### `GoalStatus`, `DiaryDayResponse`

Display-only join: habit state is never written into the entry. `Period` uses the same alignment as `habit.Service`.

### `FixEnglishResponse`

A `del` segment is always immediately followed by its `add`; the frontend relies on the pairing.

## diary_repo.go

### `Repo.ListDiaryPreviews`

The cursor is `entry_date` (strictly less-than): one diary entry per user per day.

## repo.go

### `Repo.FindSimilarEntries`

Informational only; it never merges or blocks a create.
ponytail: title-only trigram match; move to embedding similarity over content only if trigram misses too much
(`mcpconnect/related.go` already does that for its own writes).

### `createEntry`

Idempotent per day/category/text via `ON CONFLICT DO NOTHING`; no returned row means a foreign path or a repeat.

### `Repo.UpsertPathDayEntry`

One study log per path per day is read-then-write, not a DB constraint.

## service.go

### `Service.Apply`

One transaction for habit completions, captured tasks and saved analysis, so a retry never depends on dedup. The
vocabulary is reloaded since time passed after Preview.

### `Service.applyHighlights`

Re-analysis must not duplicate: dedup against prior highlights of the same kind by similarity, and new tasks also
against all open tasks. Metadata is re-applied every pass because upsert is idempotent.

### `sameTextThreshold`

Stricter than pg_trgm's 0.3: "buy milk" / "buy silk" score 0.5 and must stay distinct.

### `allowedHabitMetadata`

Unknown keys are dropped: `SetCompletionMetadata` rejects the whole call on one.

### `buildAnalyzePrompt`

Content is not sanitised on purpose: the model's start/end offsets must index into the exact stored string.

## diary_repo_db_test.go

### `TestServiceAI_RefusesWithoutConsent`

Without per-user AI consent nothing is sent to the provider.
