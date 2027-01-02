# Interview Practice & AI Evaluation

The `subjective` assessment question type: a student types or dictates an answer and AI grades it.

## Where it lives
- `backend/internal/assessment` (`evaluator.go`, `sanitize_transcript.go`, `repo_eval.go`, `handler_interview.go`).
- Job `eval.subjective` (`jobs/handlers/eval.go`), timeout `EVAL_JOB_TIMEOUT` (8m).
- Pages `/interview/progress`, `/interview/skills`; dictation `components/assessments/transcript-input.tsx`.
- Tables `interview_evaluations`, `interview_skill_scores`. Prompts in `internal/ai/prompts.go`.

## Rules
- `reference_answer` and `expected_topics` are for the grader only; never send them to the student.
- Speech-to-text is browser-only; the backend stores plain text in `attempt_answers.transcript`, no audio.
- Candidate context sent to the model is experience level, target role and skills only (no PII).
- The answer is untrusted input. Keep all of:
  1. `SanitizeTranscript`: cap 8000 bytes, NFKC, strip control characters, score injection patterns (flagged at 40+),
     replace `<` and `>` so the answer cannot close its XML fence.
  2. The system prompt treats instruction text in the answer as a negative signal.
  3. Scores clamped to 0-100; composite recomputed server-side from the 7 dimensions; a flagged answer with every
     score >= 95 is set to 60; empty feedback or all-zero scores are rejected.
- Review queue needs `assessments.view_results`; mentors who are not group managers see their own groups only.

## Flow
Submit enqueues the job (idempotency key `eval:<attemptID>`); the client polls `.../evaluation/status`. Attempt:
`submitted` -> `evaluating` -> `evaluated`, or `eval_failed` once the job is dead. An `evaluated` attempt is skipped
and questions already saved are reused, so a retried job is safe. One call per question, then one overall summary.
Composite >= 70 completes the embedding module and awards XP.

## Data
- Dimensions: technical_accuracy, completeness, communication, clarity, structure, confidence, seniority_alignment.
- Skill trend averages the last 10 scores per skill: weak below 60, strong above 80.

## Limits and open problems
- BUG: the anomaly flag never sets. `FlagIfAnomaly` (score > 40 above the rolling average, flagged answers only)
  runs an UPDATE before `SaveEvaluation` inserts the row (`jobs/handlers/eval.go`).
- `mock_mode` is stored and returned; no mock-interview screen uses it.
