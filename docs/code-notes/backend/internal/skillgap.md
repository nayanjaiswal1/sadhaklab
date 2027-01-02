# backend/internal/skillgap

## handler.go

### `defaultRecommendations`
`ponytail:` static advice; model-generated (quota-metered) recommendations are a follow-up. The gap report itself
never depends on AI.

## level.go

### `Level`
1 to 4, the same scale as `skill_targets.target_level`.

## repo.go

### `Targets`
An org's own targets replace the platform defaults (`org_id IS NULL`) for that goal only.

### `Evidence`
Coding answers are also graded into `attempt_answers.is_correct`; adding a coding source would double count.

### `difficultyFor`
Expert targets get practice one notch lower: expert is built on advanced practice.
