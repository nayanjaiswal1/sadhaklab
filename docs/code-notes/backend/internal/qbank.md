# backend/internal/qbank

## models.go

### `package qbank`
A question links to one knowledge point (`user_concept_state`), which owns status, level and schedule; qbank keeps
only question text, answers, takeaways, notes and attempts.

### `StateWeak`
Lists, topics and counts start from `user_concept_state` LEFT JOIN `learning_questions`, so every point shows (no
question: empty id, label as title). Suppressed points only with state=hidden.

### `Mastery`
Level x 25, so readiness matches the knowledge view; mastered or known is 100 whatever the attempts reached.

### `attemptedCond`
Attempted means a real hit or miss, not taught, marked known or suppressed. Created date is the earlier of save time
and last attempt, so re-imports do not look new.

## service.go

### `Service.Save`
Advisory lock `lq:<user>` stops two concurrent saves inserting the same question twice.

### `Service.Update`
Changing the topic relinks to a point on the new concept; changing only the title keeps point and history.

### `Service.Attempt`
One transaction with `knowledge.RecordTx` (hit when quality >= 2, at the current level so repeats can reach
mastery). The `lq:` idem prefix avoids `record_knowledge` collisions. Only app attempts may omit a score (AI-graded).

## handler.go

### `Handler.RegisterRoutes`
Only the AI routes need `practice_ai`, so revision works without AI.

## repo.go

### `importanceRank`
Keep in step with `importances`.

## qbank_db_test.go

### `TestMergePoints_MovesQuestions`
Merging knowledge points must move their questions, or the FK blocks the merge.
